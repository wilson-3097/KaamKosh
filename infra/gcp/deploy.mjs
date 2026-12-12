#!/usr/bin/env node
// Puts KaamKosh on Google Cloud Run (Mumbai by default): one container, one instance, HTTPS and a public address
// included. One instance only: the app keeps its rate limits and its 20 s sweep of unanswered sentences in memory.
//
//   node infra/gcp/deploy.mjs <command> [--dry-run] [--yes]
//
//   check    read only: gcloud, your login, the project, Docker, and which keys .env holds (names only)
//   enable   turn on the Cloud Run, Artifact Registry and Secret Manager APIs
//   secrets  .env -> Secret Manager, one secret per key; values are never printed
//   image    build the Docker image (linux/amd64) and push it to Artifact Registry
//   service  deploy the newest image to Cloud Run
//   all      check, enable, secrets, image, service, status: the first deploy and every later one
//   status   the service's address, and what /api/health says
//   delete   remove the service (needs --yes); the secrets and images stay
//
// --dry-run prints each command instead of running it and calls nothing at Google. See infra/gcp/README.md.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8080; // the image's (infra/Dockerfile)

/** What goes into Secret Manager as `name` and into the container as the variable `name`. */
export const SECRETS = [
  // the live database is Supabase's: .env's own DATABASE_URL points at the local one
  { name: "DATABASE_URL", from: "SUPABASE_DATABASE_URL", needed: true },
  { name: "SARVAM_API_KEY", from: "SARVAM_API_KEY", needed: false },
  { name: "LLM_API_KEY", from: "LLM_API_KEY", needed: false },
  { name: "GEMINI_API_KEY", from: "GEMINI_API_KEY", needed: false },
  { name: "ELEVENLABS_API_KEY", from: "ELEVENLABS_API_KEY", needed: false },
  // real OTP by SMS: used (and required) only when OTP_PROVIDER names their provider, else left out entirely
  {
    name: "MESSAGECENTRAL_CUSTOMER_ID",
    from: "MESSAGECENTRAL_CUSTOMER_ID",
    needed: false,
    provider: "messagecentral",
  },
  {
    name: "MESSAGECENTRAL_KEY",
    from: "MESSAGECENTRAL_KEY",
    needed: false,
    provider: "messagecentral",
  },
  { name: "TWILIO_ACCOUNT_SID", from: "TWILIO_ACCOUNT_SID", needed: false, provider: "twilio" },
  { name: "TWILIO_AUTH_TOKEN", from: "TWILIO_AUTH_TOKEN", needed: false, provider: "twilio" },
];
/** Whether a secret belongs to this deploy: the provider-bound ones only for their provider. */
const inUse = (s, k) => !k.provider || s.otp === k.provider;
// Secret Manager names allow letters, digits, - and _ ; the prefix keeps them apart from other apps in the project
const secretId = (name) => `kaamkosh-${name.toLowerCase().replaceAll("_", "-")}`;

/** KEY=value lines as Node's --env-file reads them: `export` allowed, quotes stripped, `#` ends an unquoted value. */
export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r\n|\r|\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (!m) continue;
    let v = (m[2] ?? "").trim();
    const q = v[0];
    if (q === '"' || q === "'" || q === "`") {
      const end = v.indexOf(q, 1);
      v = end > 0 ? v.slice(1, end) : v.slice(1);
    } else {
      const hash = v.indexOf("#");
      v = (hash >= 0 ? v.slice(0, hash) : v).trim();
    }
    out[m[1]] = v;
  }
  return out;
}
const readEnvFile = (path) => (existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {});

/** The deploy settings, from deploy.env over these defaults. Nothing here is a secret. */
export function settings(file = {}) {
  const pick = (k, d = "") => (file[k] || d).trim();
  const app = {};
  // plain settings the app reads; the deployed link runs on Groq and Gemini, never Claude
  for (const [k, d] of [
    ["TRUST_PROXY", "true"], // Cloud Run is one proxy hop; the app trusts it only when this is exactly "true"
    ["LLM_ORDER", "groq,gemini"],
    ["LLM_MODEL", ""],
    // Which speech provider is tried first. Empty: the app's own order (speech to text: Sarvam, then ElevenLabs;
    // speaking: ElevenLabs, then Sarvam). "elevenlabs,sarvam" puts ElevenLabs first; the other stays as the backup.
    ["STT_PROVIDER_ORDER", "sarvam,elevenlabs"],
    ["TTS_PROVIDER_ORDER", "elevenlabs,sarvam"],
    ["GEMINI_MODEL", ""],
    ["CORS_ORIGINS", ""],
    ["LIVE_URL", ""],
    // Daily ceilings, passed through only when set in deploy.env (the app has its own defaults).
    ["TTS_DAILY_CEILING", ""],
    ["TTS_PER_USER_DAY", ""],
    ["SPEECH_DAILY_CEILING", ""],
    ["MODEL_DAILY_CEILING", ""],
    ["RATE_LIMIT_FACTOR", ""], // 1 when empty; a private test deployment sets e.g. 10
    // Real OTP by SMS, passed through only when set (the app's own defaults apply otherwise).
    ["OTP_PROVIDER", ""],
    ["OTP_DAILY_CAP", ""],
    ["OTP_PER_PHONE_10MIN", ""],
    ["OTP_PER_PHONE_DAY", ""],
    ["OTP_PER_IP_HOUR", ""],
    ["TWILIO_FROM", ""], // Twilio's sender: a number, or the Messaging Service below
    ["TWILIO_MESSAGING_SERVICE_SID", ""],
    // demo-only: must be removed before real customers
    ["SHOW_OTP", "true"], // the demo link has no SMS: the app shows the code; unset, a production build would hide it
    // demo-only: must be removed before real customers
    ["LOGIN_LIMITS", "off"], // the public link never refuses a login or sign-up on a short window; the API limits guard the keys; the daily sign-up caps stay on; team-code guesses stay capped per address; the per-number wrong-OTP cap is taken when the code is hidden (SHOW_OTP=false or a real OTP_PROVIDER); the OTP send limits are never lifted by LOGIN_LIMITS; one per-address ceiling of 120 a minute on login and sign-up is never lifted
  ])
    if (pick(k, d) !== "") app[k] = pick(k, d);
  // a real provider sends the code by SMS: the demo's show-the-code switch is never sent with it
  const otp = pick("OTP_PROVIDER").toLowerCase();
  if (otp !== "" && otp !== "demo") delete app.SHOW_OTP;
  return {
    otp: otp === "demo" ? "" : otp,
    project: pick("GCP_PROJECT"),
    region: pick("GCP_REGION", "asia-south1"),
    service: pick("SERVICE_NAME", "kaamkosh"),
    repo: pick("AR_REPO", "kaamkosh"),
    memory: pick("MEMORY", "512Mi"),
    app,
  };
}

/** `--set-env-vars` with a custom delimiter, so a comma inside a value (LLM_ORDER=groq,gemini) survives. */
export const envVarsFlag = (app) => {
  const pairs = Object.entries(app).map(([k, v]) => `${k}=${v}`);
  return pairs.length ? [`--set-env-vars=^@^${pairs.join("@")}`] : [];
};
export const secretsFlag = (present) =>
  present.length
    ? [`--set-secrets=${present.map((s) => `${s.name}=${secretId(s.name)}:latest`).join(",")}`]
    : [];

const quote = (a) => (/^[\w@%+=:,./^-]+$/.test(a) ? a : `'${a.replaceAll("'", "'\\''")}'`);

function realRun(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    input: opts.input,
    cwd: opts.cwd,
    encoding: "utf8",
    stdio: [opts.input === undefined ? "inherit" : "pipe", opts.show ? "inherit" : "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) return { status: 127, stdout: "", stderr: `${cmd}: ${r.error.message}` };
  return {
    status: r.status ?? 1,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
  };
}

/** Everything a command needs; `run` and `log` are swapped in the tests. */
export function makeCtx({ s, env, dry = false, run = realRun, log = console.log, docker }) {
  const ctx = {
    s,
    env, // .env, the keys
    dry,
    log,
    docker: docker ?? process.env.DOCKER ?? "docker",
    /** Runs a command; with --dry-run it only prints it, unless it is `local` (reads this machine only). */
    sh(cmd, args, opts = {}) {
      if (dry && !opts.local) {
        log(`would run: ${[cmd, ...args].map(quote).join(" ")}`);
        return { status: 0, stdout: "", stderr: "", dry: true };
      }
      return run(cmd, args, opts);
    },
    gcloud(args, opts = {}) {
      return ctx.sh("gcloud", [...args, `--project=${s.project}`], opts);
    },
  };
  return ctx;
}

const first = (text) => text.trim().split("\n")[0] ?? "";
function must(r, what) {
  if (r.status !== 0) throw new Error(`${what} failed: ${first(r.stderr)}`);
  return r;
}
const imageUri = (ctx, tag) =>
  `${ctx.s.region}-docker.pkg.dev/${ctx.s.project}/${ctx.s.repo}/app:${tag}`;

// ---------------------------------------------------------------------------------------------------- check

export function check(ctx) {
  let bad = 0;
  const ok = (m) => ctx.log(`ok    ${m}`);
  const no = (m) => {
    bad++;
    ctx.log(`FAIL  ${m}`);
  };
  const v = ctx.sh("gcloud", ["--version"], { local: true });
  if (v.status === 0) ok(`gcloud (${first(v.stdout)})`);
  else no("gcloud not found: brew install --cask google-cloud-sdk");

  if (ctx.s.project === "") no("GCP_PROJECT is not set in infra/gcp/deploy.env");
  else ok(`project ${ctx.s.project}, region ${ctx.s.region}`);

  if (ctx.dry) ctx.log("skip  Google login (dry run)");
  else {
    const who = ctx.sh(
      "gcloud",
      ["auth", "list", "--filter=status:ACTIVE", "--format=value(account)"],
      { local: true },
    );
    if (who.status === 0 && who.stdout.trim() !== "") ok("signed in to gcloud");
    else no("not signed in: gcloud auth login");
    // A project's name is not its id. Caught here, not later as a refused call that reads like a missing permission.
    if (ctx.s.project !== "") {
      const p = ctx.sh("gcloud", [
        "projects",
        "describe",
        ctx.s.project,
        "--format=value(projectId)",
      ]);
      if (p.status === 0) ok(`project ${ctx.s.project} opens`);
      else
        no(
          `cannot open project ${ctx.s.project}: GCP_PROJECT must be the project id, not its name (gcloud projects list shows both)`,
        );
    }
  }

  const d = ctx.sh(ctx.docker, ["version", "--format", "{{.Server.Version}}"], {
    local: true,
  });
  if (d.status === 0) ok(`Docker answers (${ctx.docker})`);
  else no(`Docker does not answer (${ctx.docker}): start it, or set DOCKER`);

  if (ctx.s.otp !== "" && ctx.s.otp !== "messagecentral" && ctx.s.otp !== "twilio")
    no("OTP_PROVIDER in deploy.env must be demo, messagecentral or twilio");
  if (ctx.s.otp === "twilio" && !ctx.s.app.TWILIO_FROM && !ctx.s.app.TWILIO_MESSAGING_SERVICE_SID)
    no(
      "deploy.env has no TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID: OTP_PROVIDER=twilio needs one",
    );
  const lacking = [];
  for (const k of SECRETS) {
    if (!inUse(ctx.s, k)) continue;
    const have = (ctx.env[k.from] ?? "").trim() !== "";
    if (have) ok(`.env holds ${k.from}`);
    else if (k.provider) lacking.push(k.from);
    else if (k.needed) no(`.env has no ${k.from}: the live database address`);
    else ctx.log(`warn  .env has no ${k.from}: ${k.name} is left out, and what needs it stays off`);
  }
  if (lacking.length)
    no(
      `.env has no ${lacking.join(" and ")}: OTP_PROVIDER=${ctx.s.otp} needs ${lacking.length > 1 ? "both" : "it"}`,
    );
  return bad === 0;
}

// ---------------------------------------------------------------------------------------------------- enable

export function enable(ctx) {
  must(
    ctx.gcloud([
      "services",
      "enable",
      "run.googleapis.com",
      "artifactregistry.googleapis.com",
      "secretmanager.googleapis.com",
    ]),
    "enabling the APIs",
  );
  ctx.log("ok    Cloud Run, Artifact Registry and Secret Manager are on");
}

// ---------------------------------------------------------------------------------------------------- secrets

/** A postgres:// address with a real host: not this machine, and not the compose file's `db`. */
export function isLiveDatabase(value) {
  try {
    const u = new URL(value);
    return (
      /^postgres(ql)?:$/.test(u.protocol) &&
      !["", "localhost", "127.0.0.1", "[::1]", "db"].includes(u.hostname)
    );
  } catch {
    return false;
  }
}

export function secrets(ctx) {
  const stored = [];
  for (const k of SECRETS.filter((k) => inUse(ctx.s, k))) {
    const value = (ctx.env[k.from] ?? "").trim();
    if (value === "") {
      if (k.needed || k.provider) throw new Error(`.env has no ${k.from}`);
      ctx.log(`skip  ${k.name}: .env has no ${k.from}, so what needs it stays off`);
      continue;
    }
    if (k.name === "DATABASE_URL" && !isLiveDatabase(value))
      throw new Error(`${k.from} is not a live database address (postgres://, a real host)`);
    const id = secretId(k.name);
    if (ctx.dry) {
      ctx.log(
        `would store ${k.name} (${value.length} characters, from ${k.from} in .env) as ${id}`,
      );
      stored.push(k);
      continue;
    }
    // the value goes in on stdin, never on a command line or in the log
    const exists = ctx.gcloud(["secrets", "describe", id, "--format=value(name)"]);
    const args =
      exists.status === 0
        ? ["secrets", "versions", "add", id, "--data-file=-"]
        : ["secrets", "create", id, "--replication-policy=automatic", "--data-file=-"];
    const r = ctx.gcloud(args, { input: value });
    if (r.status !== 0)
      throw new Error(
        `storing ${k.name} failed: ${first(r.stderr).replaceAll(value, "<redacted>")}`,
      );
    ctx.log(`ok    ${k.name} stored (${value.length} characters)`);
    stored.push(k);
  }
  // the service runs as the project's default compute account: let it read these secrets
  const num = ctx.gcloud(["projects", "describe", ctx.s.project, "--format=value(projectNumber)"]);
  const member = `serviceAccount:${ctx.dry ? "<PROJECT_NUMBER>" : num.stdout.trim()}-compute@developer.gserviceaccount.com`;
  if (!ctx.dry) must(num, "reading the project number");
  for (const k of stored)
    must(
      ctx.gcloud([
        "secrets",
        "add-iam-policy-binding",
        secretId(k.name),
        `--member=${member}`,
        "--role=roles/secretmanager.secretAccessor",
        "--condition=None",
      ]),
      `letting the service read ${k.name}`,
    );
  ctx.log("ok    the service account may read the secrets");
}

// ---------------------------------------------------------------------------------------------------- image

function gitSha() {
  const r = realRun("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT });
  return r.status === 0 ? r.stdout.trim() : "local";
}
/** A tag no earlier push has: Cloud Run makes a new revision only for a new image reference. */
export const newTag = (sha, now = new Date()) =>
  `${sha}-${now.toISOString().replace(/\D/g, "").slice(0, 14)}`;

export function image(ctx, tag = newTag(gitSha())) {
  const host = `${ctx.s.region}-docker.pkg.dev`;
  const found = ctx.gcloud([
    "artifacts",
    "repositories",
    "describe",
    ctx.s.repo,
    `--location=${ctx.s.region}`,
    "--format=value(name)",
  ]);
  if (found.dry || found.status !== 0)
    must(
      ctx.gcloud([
        "artifacts",
        "repositories",
        "create",
        ctx.s.repo,
        "--repository-format=docker",
        `--location=${ctx.s.region}`,
      ]),
      "creating the Artifact Registry repository",
    );
  must(ctx.sh("gcloud", ["auth", "configure-docker", host, "--quiet"]), "docker login to Google");
  const ref = imageUri(ctx, tag);
  must(
    ctx.sh(
      ctx.docker,
      ["build", "--platform", "linux/amd64", "-f", "infra/Dockerfile", "-t", ref, "."],
      { cwd: ROOT, show: true },
    ),
    "docker build",
  );
  must(ctx.sh(ctx.docker, ["push", ref], { show: true }), "docker push");
  ctx.log(`ok    image ${ref}`);
  return ref;
}

// ---------------------------------------------------------------------------------------------------- service

function newestImage(ctx) {
  const r = ctx.gcloud([
    "artifacts",
    "docker",
    "images",
    "list",
    `${ctx.s.region}-docker.pkg.dev/${ctx.s.project}/${ctx.s.repo}/app`,
    "--sort-by=~CREATE_TIME",
    "--limit=1",
    "--include-tags",
    "--format=value(IMAGE,TAGS)",
  ]);
  must(r, "finding the newest image");
  const [img, tags] = first(r.stdout).split(/\s+/);
  if (!img || !tags) throw new Error("no image pushed yet: run the image command first");
  return `${img}:${tags.split(",")[0]}`;
}

export function service(ctx, ref) {
  const img = ref ?? (ctx.dry ? imageUri(ctx, "<TAG>") : newestImage(ctx));
  const present = SECRETS.filter((k) => inUse(ctx.s, k)).filter(
    (k) => ctx.dry || (ctx.env[k.from] ?? "").trim() !== "",
  );
  must(
    ctx.gcloud(
      [
        "run",
        "deploy",
        ctx.s.service,
        `--image=${img}`,
        `--region=${ctx.s.region}`,
        "--allow-unauthenticated",
        `--port=${PORT}`,
        // one always-on instance: the limits and the 20 s sweep live in memory
        "--min-instances=1",
        "--max-instances=1",
        "--no-cpu-throttling",
        `--memory=${ctx.s.memory}`,
        "--timeout=60",
        ...envVarsFlag(ctx.s.app),
        ...secretsFlag(present),
      ],
      { show: true },
    ),
    "gcloud run deploy",
  );
  ctx.log("ok    deployed");
}

// ---------------------------------------------------------------------------------------------------- status / delete

export async function status(ctx) {
  const r = ctx.gcloud([
    "run",
    "services",
    "describe",
    ctx.s.service,
    `--region=${ctx.s.region}`,
    "--format=value(status.url)",
  ]);
  must(r, "reading the service");
  const url = r.stdout.trim();
  ctx.log(ctx.dry ? "address: <printed after deploy>" : `address: ${url}`);
  if (ctx.dry || !url) return;
  try {
    const res = await fetch(`${url}/api/health`);
    ctx.log(`health: ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (e) {
    ctx.log(`health: not reachable (${e.message})`);
  }
}

export function remove(ctx, yes) {
  if (!yes && !ctx.dry) throw new Error("delete needs --yes");
  must(
    ctx.gcloud(["run", "services", "delete", ctx.s.service, `--region=${ctx.s.region}`, "--quiet"]),
    "deleting the service",
  );
  ctx.log("ok    service deleted (secrets and images stay)");
}

// ---------------------------------------------------------------------------------------------------- main

export async function main(argv, ctxOverride) {
  const [cmd, ...flags] = argv;
  const dry = flags.includes("--dry-run");
  const yes = flags.includes("--yes");
  const s = settings(readEnvFile(join(ROOT, "infra/gcp/deploy.env")));
  const ctx = ctxOverride ?? makeCtx({ s, env: readEnvFile(join(ROOT, ".env")), dry });
  const needProject = () => {
    if (ctx.s.project === "") throw new Error("GCP_PROJECT is not set in infra/gcp/deploy.env");
  };
  switch (cmd) {
    case "check":
      return check(ctx) ? 0 : 1;
    case "enable":
      needProject();
      enable(ctx);
      return 0;
    case "secrets":
      needProject();
      secrets(ctx);
      return 0;
    case "image":
      needProject();
      image(ctx);
      return 0;
    case "service":
      needProject();
      service(ctx);
      return 0;
    case "status":
      needProject();
      await status(ctx);
      return 0;
    case "delete":
      needProject();
      remove(ctx, yes);
      return 0;
    case "all": {
      if (!check(ctx)) throw new Error("check failed: fix the lines marked FAIL");
      enable(ctx);
      secrets(ctx);
      const ref = image(ctx);
      service(ctx, ref);
      await status(ctx);
      return 0;
    }
    default:
      console.log(
        "usage: node infra/gcp/deploy.mjs check|enable|secrets|image|service|all|status|delete [--dry-run] [--yes]",
      );
      return cmd ? 2 : 0;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(`error: ${e.message}`);
      process.exit(1);
    },
  );
}
