#!/usr/bin/env node
// Puts KaamKosh on AWS as an Amazon ECS Express Mode service: Fargate tasks behind a managed load balancer, HTTPS
// and a public address included. One task only: the app keeps its limits and provider switches in memory.
//
//   node infra/aws/deploy.mjs <command> [--dry-run] [--yes]
//
//   check    read only: the AWS CLI, your AWS login, Docker, and which keys .env holds (names only, never values)
//   roles    the two IAM roles Express Mode needs
//   secrets  .env -> AWS Secrets Manager, one secret per key; values are never printed
//   image    build the Docker image and push it to ECR
//   service  create the service, or update it to the newest image
//   all      check, roles, secrets, image, service, status: the first deploy and every later one
//   restart  start fresh tasks on the same image (after a secret changed)
//   status   the service's state and address, and what /api/health says
//   delete   remove the service (needs --yes); the roles, secrets and images stay
//
// --dry-run prints each command instead of running it and calls nothing at AWS. See infra/aws/README.md.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PORT = 8080; // the image's (infra/Dockerfile)
const HEALTH = "/api/health";

/** What goes into Secrets Manager as `kaamkosh/<name>` and into the container as the variable `name`. */
export const SECRETS = [
  // the live database is Supabase's: .env's own DATABASE_URL points at the local one
  { name: "DATABASE_URL", from: "SUPABASE_DATABASE_URL", needed: true },
  { name: "SARVAM_API_KEY", from: "SARVAM_API_KEY", needed: false },
  { name: "LLM_API_KEY", from: "LLM_API_KEY", needed: false },
  { name: "GEMINI_API_KEY", from: "GEMINI_API_KEY", needed: false },
];
const secretId = (name) => `kaamkosh/${name}`;

const MANAGED = "arn:aws:iam::aws:policy/service-role/";
export const ROLES = {
  execution: {
    name: "kaamkosh-ecs-execution",
    principal: "ecs-tasks.amazonaws.com",
    policy: `${MANAGED}AmazonECSTaskExecutionRolePolicy`,
  },
  infrastructure: {
    name: "kaamkosh-ecs-infrastructure",
    principal: "ecs.amazonaws.com",
    policy: `${MANAGED}AmazonECSInfrastructureRoleforExpressGatewayServices`,
  },
};

export const trustPolicy = (principal) => ({
  Version: "2012-10-17",
  Statement: [{ Effect: "Allow", Principal: { Service: principal }, Action: "sts:AssumeRole" }],
});

/** The execution role reads the secrets when a task starts. */
export const secretsPolicy = (region, account) => ({
  Version: "2012-10-17",
  Statement: [
    {
      Effect: "Allow",
      Action: "secretsmanager:GetSecretValue",
      Resource: `arn:aws:secretsmanager:${region}:${account}:secret:${secretId("*")}`,
    },
  ],
});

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

/**
 * The deploy settings, from deploy.env over these defaults. Only the AWS region may also come from the shell: a
 * deploy must not pick up the local .env's values that a shell happens to hold.
 */
export function settings(file = {}, shell = {}) {
  const pick = (k, d = "") => (file[k] || d).trim();
  const app = {};
  // plain, non-secret settings the app reads; the deployed link runs on Groq and Gemini, never Claude
  for (const [k, d] of [
    ["TRUST_PROXY", "true"], // exactly one proxy hop: the load balancer
    ["LLM_ORDER", "groq,gemini"],
    ["LLM_MODEL", ""],
    ["GEMINI_MODEL", ""],
    ["CORS_ORIGINS", ""],
    ["LIVE_URL", ""],
  ])
    if (pick(k, d) !== "") app[k] = pick(k, d);
  return {
    region: (shell.AWS_REGION || pick("AWS_REGION", "ap-south-1")).trim(),
    cluster: "default",
    service: pick("SERVICE_NAME", "kaamkosh"),
    repo: pick("ECR_REPO", "kaamkosh"),
    cpu: pick("CPU", "512"),
    memory: pick("MEMORY", "1024"),
    app,
  };
}

/** The primary container of the Express service, as `--primary-container` takes it. */
export function containerJson(image, secretArns, app) {
  return {
    image,
    containerPort: PORT,
    environment: Object.entries(app).map(([name, value]) => ({ name, value })),
    secrets: SECRETS.filter((s) => secretArns[s.name]).map((s) => ({
      name: s.name,
      valueFrom: secretArns[s.name],
    })),
  };
}

const quote = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replaceAll("'", "'\\''")}'`);

function realRun(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    input: opts.input,
    cwd: opts.cwd,
    encoding: "utf8",
    stdio: [opts.input === undefined ? "inherit" : "pipe", opts.show ? "inherit" : "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) return { status: 127, stdout: "", stderr: `${cmd}: ${r.error.message}` };
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** Everything a command needs; `run`, `log` and `sleep` are swapped in the tests. */
export function makeCtx({ s, env, dry = false, run = realRun, log = console.log, sleep, docker }) {
  const ctx = {
    s,
    env, // .env, the keys
    dry,
    log,
    docker: docker ?? process.env.DOCKER ?? "docker",
    sleep: sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
    /** Runs a command; with --dry-run it only prints it, unless it is `local` (reads this machine only). */
    sh(cmd, args, opts = {}) {
      if (dry && !opts.local) {
        log(`would run: ${[cmd, ...args].map(quote).join(" ")}`);
        return { status: 0, stdout: "", stderr: "", dry: true };
      }
      return run(cmd, args, opts);
    },
    aws(args, opts = {}) {
      return ctx.sh("aws", [...args, "--region", s.region], opts);
    },
    _account: null,
    account() {
      if (dry) return "<ACCOUNT_ID>";
      if (!ctx._account) {
        const r = run("aws", [
          "sts",
          "get-caller-identity",
          "--query",
          "Account",
          "--output",
          "text",
        ]);
        if (r.status !== 0) throw new Error(`not signed in to AWS: ${first(r.stderr)}`);
        ctx._account = r.stdout.trim();
      }
      return ctx._account;
    },
  };
  return ctx;
}

const first = (text) => text.trim().split("\n")[0] ?? "";
function must(r, what) {
  if (r.status !== 0) throw new Error(`${what} failed: ${first(r.stderr)}`);
  return r;
}
const arnOf = {
  role: (ctx, name) => `arn:aws:iam::${ctx.account()}:role/${name}`,
  service: (ctx) =>
    `arn:aws:ecs:${ctx.s.region}:${ctx.account()}:service/${ctx.s.cluster}/${ctx.s.service}`,
};
const repoUri = (ctx) => `${ctx.account()}.dkr.ecr.${ctx.s.region}.amazonaws.com/${ctx.s.repo}`;

// ---------------------------------------------------------------------------------------------------- check

export function check(ctx) {
  let bad = 0;
  const ok = (m) => ctx.log(`ok    ${m}`);
  const no = (m) => {
    bad++;
    ctx.log(`FAIL  ${m}`);
  };
  const version = first(ctx.sh("aws", ["--version"], { local: true }).stdout) || "aws not found";
  const skeleton = ctx.sh(
    "aws",
    ["ecs", "create-express-gateway-service", "--generate-cli-skeleton"],
    {
      local: true,
    },
  );
  if (skeleton.status === 0) ok(`the AWS CLI (${version}) knows ECS Express Mode`);
  else
    no(`the AWS CLI (${version}) does not know ECS Express Mode: install the current AWS CLI v2`);

  if (ctx.dry) ctx.log("skip  AWS login (dry run)");
  else
    try {
      ok(`signed in to AWS account ${ctx.account()}, region ${ctx.s.region}`);
    } catch (e) {
      no(e.message);
    }

  const dockerOk = ctx.sh(ctx.docker, ["version", "--format", "{{.Server.Version}}"], {
    local: true,
  });
  if (dockerOk.status === 0) ok(`Docker answers (${ctx.docker})`);
  else no(`Docker does not answer (${ctx.docker}): start it, or set DOCKER to the right command`);

  for (const k of SECRETS) {
    const have = (ctx.env[k.from] ?? "").trim() !== "";
    if (have) ok(`.env holds ${k.from}`);
    else if (k.needed) no(`.env has no ${k.from}: the live database address`);
    else ctx.log(`warn  .env has no ${k.from}: ${k.name} is left out, and what needs it stays off`);
  }
  return bad === 0;
}

// ----------------------------------------------------------------------------------------------- roles

export async function roles(ctx) {
  for (const r of Object.values(ROLES)) {
    const got = ctx.aws(["iam", "get-role", "--role-name", r.name]);
    if (!got.dry && got.status === 0) ctx.log(`ok    role ${r.name} exists`);
    else {
      if (!got.dry && !/NoSuchEntity/.test(got.stderr)) must(got, `looking for role ${r.name}`);
      must(
        ctx.aws([
          "iam",
          "create-role",
          "--role-name",
          r.name,
          "--assume-role-policy-document",
          JSON.stringify(trustPolicy(r.principal)),
          "--description",
          "KaamKosh on ECS Express Mode",
        ]),
        `creating role ${r.name}`,
      );
      ctx.log(`ok    role ${r.name} created (a new role can take a minute to be usable)`);
    }
    must(
      ctx.aws(["iam", "attach-role-policy", "--role-name", r.name, "--policy-arn", r.policy]),
      `attaching ${r.policy} to ${r.name}`,
    );
  }
  must(
    ctx.aws([
      "iam",
      "put-role-policy",
      "--role-name",
      ROLES.execution.name,
      "--policy-name",
      "kaamkosh-secrets",
      "--policy-document",
      JSON.stringify(secretsPolicy(ctx.s.region, ctx.account())),
    ]),
    "letting the execution role read the secrets",
  );
  ctx.log("ok    the execution role may read the kaamkosh/ secrets");
}

// --------------------------------------------------------------------------------------------- secrets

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
  for (const k of SECRETS) {
    const value = (ctx.env[k.from] ?? "").trim();
    if (value === "") {
      if (k.needed) throw new Error(`.env has no ${k.from}`);
      ctx.log(`skip  ${k.name}: .env has no ${k.from}, so what needs it stays off`);
      continue;
    }
    if (k.name === "DATABASE_URL" && !isLiveDatabase(value))
      throw new Error(
        `${k.from} is not a live database address (postgres://, a real host, not this machine)`,
      );

    const exists = ctx.aws(["secretsmanager", "describe-secret", "--secret-id", secretId(k.name)]);
    const found = !exists.dry && exists.status === 0;
    if (!found && !exists.dry && !/ResourceNotFoundException/.test(exists.stderr))
      must(exists, `looking for secret ${secretId(k.name)}`);

    if (ctx.dry) {
      ctx.log(
        `would store ${k.name} (${value.length} characters, from ${k.from} in .env) as ${secretId(k.name)}`,
      );
      continue;
    }
    // the value goes through a private file, never through a command line or the log
    const dir = mkdtempSync(join(tmpdir(), "kaamkosh-"));
    const file = join(dir, "value");
    try {
      writeFileSync(file, value, { mode: 0o600 });
      const args = found
        ? [
            "secretsmanager",
            "put-secret-value",
            "--secret-id",
            secretId(k.name),
            "--secret-string",
            `file://${file}`,
          ]
        : [
            "secretsmanager",
            "create-secret",
            "--name",
            secretId(k.name),
            "--secret-string",
            `file://${file}`,
          ];
      const r = ctx.aws(args);
      if (r.status !== 0)
        throw new Error(
          `storing ${k.name} failed: ${first(r.stderr).replaceAll(value, "<redacted>")}`,
        );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    ctx.log(`ok    ${k.name} stored (${value.length} characters)`);
  }
}

// ------------------------------------------------------------------------------------------------ image

function gitSha() {
  const r = realRun("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT });
  return r.status === 0 ? r.stdout.trim() : "local";
}

/** A tag no earlier push has: the service is told to deploy it, and ECS redeploys only on a new image. */
export const newTag = (sha, now = new Date()) =>
  `${sha}-${now.toISOString().replace(/\D/g, "").slice(0, 14)}`;

export function image(ctx, tag = newTag(gitSha())) {
  const uri = repoUri(ctx);
  const found = ctx.aws(["ecr", "describe-repositories", "--repository-names", ctx.s.repo]);
  if (found.dry || found.status !== 0) {
    if (!found.dry && !/RepositoryNotFoundException/.test(found.stderr))
      must(found, "looking for the ECR repository");
    must(
      ctx.aws([
        "ecr",
        "create-repository",
        "--repository-name",
        ctx.s.repo,
        "--image-scanning-configuration",
        "scanOnPush=true",
      ]),
      "creating the ECR repository",
    );
  }
  const password = ctx.aws(["ecr", "get-login-password"]);
  must(password, "asking ECR for a login");
  must(
    ctx.sh(ctx.docker, ["login", "--username", "AWS", "--password-stdin", uri.split("/")[0]], {
      input: password.stdout,
    }),
    "docker login to ECR",
  );
  const ref = `${uri}:${tag}`;
  must(
    ctx.sh(
      ctx.docker,
      ["build", "--platform", "linux/amd64", "-f", "infra/Dockerfile", "-t", ref, "."],
      {
        cwd: ROOT,
        show: true,
      },
    ),
    "docker build",
  );
  must(ctx.sh(ctx.docker, ["push", ref], { show: true }), "docker push");
  ctx.log(`ok    pushed ${ref}`);
  return ref;
}

function latestImage(ctx) {
  const r = ctx.aws([
    "ecr",
    "describe-images",
    "--repository-name",
    ctx.s.repo,
    "--query",
    "sort_by(imageDetails[?imageTags],&imagePushedAt)[-1].imageTags[0]",
    "--output",
    "text",
  ]);
  must(r, "listing the images in ECR");
  const tag = r.dry ? "<NEWEST_TAG>" : r.stdout.trim();
  if (!tag || tag === "None")
    throw new Error("ECR holds no image yet: run the image command first");
  return `${repoUri(ctx)}:${tag}`;
}

// ----------------------------------------------------------------------------------------------- service

function secretArns(ctx) {
  const out = {};
  for (const k of SECRETS) {
    const r = ctx.aws([
      "secretsmanager",
      "describe-secret",
      "--secret-id",
      secretId(k.name),
      "--query",
      "ARN",
      "--output",
      "text",
    ]);
    if (ctx.dry)
      out[k.name] =
        `arn:aws:secretsmanager:${ctx.s.region}:<ACCOUNT_ID>:secret:${secretId(k.name)}-xxxxxx`;
    else if (r.status === 0) out[k.name] = r.stdout.trim();
    else if (k.needed)
      throw new Error(
        `secret ${secretId(k.name)} is not in Secrets Manager: run the secrets command first`,
      );
  }
  return out;
}

export async function service(ctx, ref) {
  const container = containerJson(ref ?? latestImage(ctx), secretArns(ctx), ctx.s.app);
  const shared = [
    "--primary-container",
    JSON.stringify(container),
    "--cpu",
    ctx.s.cpu,
    "--memory",
    ctx.s.memory,
    "--health-check-path",
    HEALTH,
    // one task: the limits, provider switches and live-update streams live in the process
    "--scaling-target",
    JSON.stringify({ minTaskCount: 1, maxTaskCount: 1 }),
    "--monitor-resources",
    "DEPLOYMENT",
    "--monitor-mode",
    "TEXT-ONLY",
  ];
  const now = ctx.aws([
    "ecs",
    "describe-services",
    "--cluster",
    ctx.s.cluster,
    "--services",
    ctx.s.service,
    "--query",
    "services[0].status",
    "--output",
    "text",
  ]);
  const exists = !now.dry && now.status === 0 && now.stdout.trim() === "ACTIVE";
  if (!now.dry) must(now, "looking for the service");

  if (exists) {
    ctx.log(`updating the service ${ctx.s.service} ...`);
    must(
      ctx.aws(
        ["ecs", "update-express-gateway-service", "--service-arn", arnOf.service(ctx), ...shared],
        { show: true },
      ),
      "updating the service",
    );
    return;
  }
  ctx.log(`creating the service ${ctx.s.service} (the first deploy takes several minutes) ...`);
  const create = [
    "ecs",
    "create-express-gateway-service",
    "--service-name",
    ctx.s.service,
    "--cluster",
    ctx.s.cluster,
    "--execution-role-arn",
    arnOf.role(ctx, ROLES.execution.name),
    "--infrastructure-role-arn",
    arnOf.role(ctx, ROLES.infrastructure.name),
    "--cpu-architecture",
    "X86_64",
    ...shared,
  ];
  // a role made a minute ago may not be usable yet: ECS says it cannot assume it
  for (let attempt = 1; ; attempt++) {
    const r = ctx.aws(create, { show: true });
    if (r.status === 0) return;
    if (attempt >= 5 || !/assume|service.linked.role/i.test(r.stderr))
      must(r, "creating the service");
    ctx.log(`the new roles are not usable yet; trying again in 20 seconds (${attempt} of 5)`);
    await ctx.sleep(20_000);
  }
}

export function restart(ctx) {
  must(
    ctx.aws([
      "ecs",
      "update-service",
      "--cluster",
      ctx.s.cluster,
      "--service",
      ctx.s.service,
      "--force-new-deployment",
    ]),
    "restarting the service",
  );
  ctx.log("ok    new tasks are starting; they read the secrets again");
}

export async function status(ctx) {
  const r = ctx.aws([
    "ecs",
    "describe-express-gateway-service",
    "--service-arn",
    arnOf.service(ctx),
    "--output",
    "json",
  ]);
  if (ctx.dry) return;
  must(r, "reading the service");
  const svc = JSON.parse(r.stdout).service ?? JSON.parse(r.stdout);
  const endpoint = svc.activeConfigurations?.[0]?.ingressPaths?.[0]?.endpoint;
  ctx.log(`service ${ctx.s.service}: ${svc.status?.statusCode ?? "unknown"}`);
  if (!endpoint) return ctx.log("no address yet");
  const url = endpoint.includes("://") ? endpoint : `https://${endpoint}`;
  ctx.log(`address: ${url}`);
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}${HEALTH}`, {
      signal: AbortSignal.timeout(10_000),
    });
    ctx.log(`health: ${res.status} ${(await res.text()).slice(0, 300)}`);
  } catch (e) {
    ctx.log(`health: no answer yet (${e.message})`);
  }
}

export function remove(ctx, yes) {
  if (!yes && !ctx.dry) throw new Error("this removes the live service: run it again with --yes");
  must(
    ctx.aws(
      [
        "ecs",
        "delete-express-gateway-service",
        "--service-arn",
        arnOf.service(ctx),
        "--monitor-resources",
        "RESOURCE",
        "--monitor-mode",
        "TEXT-ONLY",
      ],
      { show: true },
    ),
    "deleting the service",
  );
  ctx.log(
    "ok    the service is gone; the roles, secrets and images in ECR stay (README: Stopping)",
  );
}

// ---------------------------------------------------------------------------------------------- the CLI

export async function main(argv, io = {}) {
  const log = io.log ?? console.log;
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const [command] = argv.filter((a) => !a.startsWith("--"));
  const commands = [
    "check",
    "roles",
    "secrets",
    "image",
    "service",
    "all",
    "restart",
    "status",
    "delete",
  ];
  if (!commands.includes(command ?? "")) {
    log(
      `Usage: node infra/aws/deploy.mjs <${commands.join("|")}> [--dry-run] [--yes]  (see infra/aws/README.md)`,
    );
    return command === undefined || flags.has("--help") ? 0 : 2;
  }
  const s = io.s ?? settings(readEnvFile(join(ROOT, "infra/aws/deploy.env")), process.env);
  const env = io.env ?? readEnvFile(join(ROOT, ".env"));
  const ctx = makeCtx({ ...io, s, env, dry: flags.has("--dry-run"), log });
  if (ctx.dry) log("DRY RUN: nothing is changed, and AWS is not called.");
  try {
    if (command === "check") return check(ctx) ? 0 : 1;
    if (command === "roles") await roles(ctx);
    else if (command === "secrets") secrets(ctx);
    else if (command === "image") image(ctx);
    else if (command === "service") await service(ctx);
    else if (command === "restart") restart(ctx);
    else if (command === "status") await status(ctx);
    else if (command === "delete") remove(ctx, flags.has("--yes"));
    else {
      if (!check(ctx)) throw new Error("fix what FAILs above, then run it again");
      await roles(ctx);
      secrets(ctx);
      await service(ctx, image(ctx));
      await status(ctx);
    }
    return 0;
  } catch (e) {
    log(`ERROR ${e.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = await main(process.argv.slice(2));
