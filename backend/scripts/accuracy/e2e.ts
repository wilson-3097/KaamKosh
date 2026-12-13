// Run: npm run acc:e2e -- [--rules] [--match regex-of-id] [--lang hi-latin] [--cat paid] [--id paid-hl-1] [--pause 0]
// The real backend, a real database (kk_acc, own scratch Postgres on localhost:5443, never the live one), the phone's
// own calls (POST /api/say as the app sends it, the commit endpoint after the countdown, a tapped choice). Rows are in
// e2e-rows.ts (format at its top). Model mode = the providers named in ../../.env (LLM_ORDER); --rules removes their
// keys. Prints only what the app answers, never a key or a URL. Reports go to ./out/ (gitignored).
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { JobList, JobSummary, SayResponse } from "@kaamkosh/shared/types";
import { sameLoose } from "../../src/say/names.ts";
import { type E2ELang, type E2ERow, ROWS } from "./e2e-rows.ts";
import type { PayState } from "./generate.ts";

const args = process.argv.slice(2);
const flag = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const rules = args.includes("--rules");
const PORT = 8121;
const BASE = `http://127.0.0.1:${PORT}`;
const DB = "kk_acc";
const HERE = new URL(".", import.meta.url).pathname;
const BACKEND = new URL("../../", import.meta.url).pathname;
const DOCKER = "/usr/local/bin/docker";
const CONTAINER = "kk-scratch-5443";

// ---- the database: only kk_acc in the scratch container on localhost:5443
const dockerEnv = (k: string) =>
  execFileSync(DOCKER, ["exec", CONTAINER, "printenv", k], { encoding: "utf8" }).trim();
const dbUser = dockerEnv("POSTGRES_USER");
const psql = (db: string, sql: string) =>
  execFileSync(DOCKER, ["exec", CONTAINER, "psql", "-U", dbUser, "-d", db, "-tAc", sql], {
    encoding: "utf8",
  });
const admin = dockerEnv("POSTGRES_DB");
if (psql(admin, `select 1 from pg_database where datname='${DB}'`).trim() !== "1")
  psql(admin, `create database ${DB}`);
const dbUrl = `postgres://${dbUser}:${dockerEnv("POSTGRES_PASSWORD")}@localhost:5443/${DB}`;
const u = new URL(dbUrl);
if (u.hostname !== "localhost" || u.port !== "5443" || u.pathname !== `/${DB}`)
  throw new Error("refusing: not kk_acc on localhost:5443");

// ---- the child env: ../../.env, the database and port ours, no other database, no rate limit in the way
function envFile(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m?.[1] && m[2] !== undefined) out[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
}
const env: Record<string, string | undefined> = {
  ...envFile(`${BACKEND}../.env`),
  ...process.env, // the command line wins over .env (e.g. LLM_ORDER=groq,gemini)
  DATABASE_URL: dbUrl,
  PORT: String(PORT),
  RATE_LIMIT_FACTOR: "50",
};
delete env.SUPABASE_DATABASE_URL;
if (rules)
  for (const k of [
    "LLM_API_KEY",
    "GEMINI_API_KEY",
    "GROQ_API_KEY",
    "ANTHROPIC_API_KEY",
    "CLAUDE_CODE_OAUTH_TOKEN",
  ])
    delete env[k];

// ---- reseed, then start the backend
execFileSync(process.execPath, ["src/seed.ts", "--reset"], { cwd: BACKEND, env, stdio: "ignore" });
if (
  await fetch(`${BASE}/api/health`).then(
    () => true,
    () => false,
  )
)
  throw new Error(`port ${PORT} is already in use`);
const server: ChildProcess = spawn(process.execPath, ["src/server.ts"], {
  cwd: BACKEND,
  env,
  stdio: "ignore",
});
const stop = () => server.kill();
process.on("exit", stop);
for (let i = 0; ; i++) {
  if (
    await fetch(`${BASE}/api/health`).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  if (i > 60) throw new Error("backend did not start");
  await new Promise((r) => setTimeout(r, 500));
}

// ---- the API as the phone calls it
async function api<T>(
  method: string,
  path: string,
  token: string | null,
  body?: FormData | object,
): Promise<{ status: number; json: T; ms: number }> {
  for (let tries = 0; ; tries++) {
    const t0 = performance.now();
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(token && { authorization: `Bearer ${token}` }),
        ...(body && !(body instanceof FormData) && { "content-type": "application/json" }),
      },
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    });
    const ms = Math.round(performance.now() - t0);
    if (res.status === 429 && tries < 5) {
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    return { status: res.status, json: (await res.json().catch(() => null)) as T, ms };
  }
}
const LOGINS = {
  imran: { mobile: "9000000001", otp: "111111" },
  meena: { mobile: "9000000002", otp: "222222" },
  raju: { mobile: "9000000003", otp: "333333" },
};
const login = async (who: keyof typeof LOGINS) =>
  (await api<{ token: string }>("POST", "/api/login", null, LOGINS[who])).json.token;
const jobsOf = async (token: string): Promise<JobSummary[]> =>
  (await api<JobList>("GET", "/api/jobs", token)).json.jobs;
const newest = (jobs: JobSummary[], customer: string) =>
  jobs
    .filter((j) => j.customer && sameLoose(j.customer, customer))
    .sort((a, b) => b.number - a.number)[0];

const kindOf = (r: SayResponse | null): string => {
  const k = r?.card?.kind;
  return k === "question" ? "asked" : (k ?? "none");
};
const lineText = (l: SayResponse["reply"]) => (l ? `${l.en} ${l.hi}` : "");
const digits = (s: string) =>
  s.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))).replace(/(\d),(?=\d)/g, "$1");
const payOf = (p: JobSummary["payment"]): PayState =>
  p === "received" ? "full" : p === "partial" ? "part" : p === "pending" ? "pending" : "none";

type TurnLog = {
  say: string;
  kind: string;
  ms: number;
  nlu_ms: number;
  model: boolean;
  reply: string;
};
type Result = {
  id: string;
  lang: E2ELang;
  cat: string;
  ok: boolean;
  fails: string[];
  turns: TurnLog[];
  got: Record<string, unknown>;
  want: unknown;
};

async function runRow(row: E2ERow): Promise<Result> {
  const tokens = new Map<string, string>();
  const tokenOf = async (w: keyof typeof LOGINS) => {
    const have = tokens.get(w) ?? (await login(w));
    tokens.set(w, have);
    return have;
  };
  // the job list is read as the manager when a technician speaks (a technician sees only his own jobs)
  const token = await tokenOf(row.user === "raju" ? "meena" : row.user);
  const before = await jobsOf(token);
  const x = row.expect;
  const pageJob = x.target ? newest(before, x.target) : undefined;
  const fails: string[] = [];
  const turns: TurnLog[] = [];
  let prev: {
    id: string;
    held: string | null;
    tk: string;
    response: SayResponse;
    screen: string;
    jobId: number | null;
  } | null = null;
  let last: SayResponse | null = null;
  let readBack: SayResponse | null = null;
  const commit = async () => {
    if (!prev?.held) return;
    const out = await api<{ response: SayResponse | null }>(
      "POST",
      `/api/held/${prev.held}/commit`,
      prev.tk,
    );
    if (out.json?.response) last = out.json.response;
    prev.held = null;
  };
  for (const [i, turn] of row.turns.entries()) {
    if (!turn.correction) await commit();
    const tk = await tokenOf(turn.as ?? row.user);
    const form = new FormData();
    const id = randomUUID();
    form.append("client_id", id);
    let screen = prev?.screen ?? "jobs";
    let jobId: number | null = null;
    let text = turn.say ?? "";
    if (turn.choose !== undefined) {
      const q = prev?.response.card?.kind === "question" ? prev.response.card.choices : [];
      const c =
        typeof turn.choose === "number"
          ? q[turn.choose]
          : q.find((c) => c.title.toLowerCase().includes(String(turn.choose).toLowerCase()));
      if (!c) {
        fails.push(`turn ${i + 1}: no choice "${turn.choose}" to tap`);
        break;
      }
      text = c.text;
      jobId = c.job_id ?? null;
      form.append("source", "choice");
      if (c.create) form.append("create", "true");
    } else {
      screen = turn.page ? "job" : "jobs";
      // a job made by an earlier turn of the row is the job page too
      const pj = pageJob ?? (x.customer ? newest(await jobsOf(token), x.customer) : undefined);
      jobId = turn.page ? (pj?.id ?? null) : null;
      form.append("source", "device_speech");
      form.append("hold", "true");
      if (turn.follow && prev) form.append("prev_turn", prev.id);
      if (turn.follow && prev?.response.transcript)
        form.append("prev_transcript", prev.response.transcript.slice(0, 300));
    }
    form.append("screen", screen);
    form.append("text", text);
    if (jobId !== null) form.append("job_id", String(jobId));
    const res = await api<SayResponse>("POST", "/api/say", tk, form);
    const r = res.json;
    if (res.status !== 200 || !r?.card) {
      fails.push(`turn ${i + 1}: HTTP ${res.status}`);
      turns.push({
        say: text,
        kind: `http${res.status}`,
        ms: res.ms,
        nlu_ms: 0,
        model: false,
        reply: "",
      });
      break;
    }
    prev = { id, held: r.held?.id ?? null, tk, response: r, screen, jobId };
    last = r;
    if (r.held) readBack = r;
    if (turn.kind && !r.held && kindOf(r) !== turn.kind)
      fails.push(`turn ${i + 1} kind: want ${turn.kind}, got ${kindOf(r)}`);
    turns.push({
      say: text,
      kind: kindOf(r),
      ms: res.ms,
      nlu_ms: r.ms?.nlu ?? 0,
      model: r.mode?.nlu === "model",
      reply: r.reply?.en ?? "",
    });
    if (turn.kind && r.held) {
      await commit();
      if (kindOf(last) !== turn.kind)
        fails.push(`turn ${i + 1} kind: want ${turn.kind}, got ${kindOf(last)}`);
    }
  }
  await commit();
  const kind = kindOf(last);
  if (x.kind && kind !== x.kind) fails.push(`kind: want ${x.kind}, got ${kind}`);

  const after = await jobsOf(token);
  const made = after.filter((j) => !before.some((b) => b.id === j.id));
  const wantJobs = x.jobs ?? (x.target ? 0 : 1);
  if (made.length !== wantJobs) fails.push(`jobs created: want ${wantJobs}, got ${made.length}`);
  const job = x.target
    ? newest(after, x.target)
    : (x.customer && newest(made, x.customer)) || made.sort((a, b) => b.number - a.number)[0];
  const got: Record<string, unknown> = { jobs: made.length, kind };
  const has = (field: string, want: unknown, have: unknown) => {
    got[field] = have;
    if (want !== undefined && want !== have) fails.push(`${field}: want ${want}, got ${have}`);
  };
  const needsJob = [
    "customer",
    "work",
    "total",
    "paid",
    "due",
    "cost",
    "pay",
    "status",
    "assignee",
  ].some((k) => (x as Record<string, unknown>)[k] !== undefined);
  if (!job) {
    if (needsJob) fails.push("no job found to compare");
  } else {
    got.number = job.number;
    got.customer = job.customer;
    if (x.customer !== undefined && !(job.customer && sameLoose(job.customer, x.customer)))
      fails.push(`customer: want ${x.customer}, got ${job.customer}`);
    const work = (
      job.work?.en === job.work?.hi
        ? (job.work?.en ?? "")
        : `${job.work?.en ?? ""} ${job.work?.hi ?? ""}`
    ).toLowerCase();
    got.work = work.trim();
    for (const w of x.work ?? [])
      if (!w.split("|").some((a) => work.includes(a.toLowerCase())))
        fails.push(`work: want "${w}", got "${work.trim()}"`);
    has("total", x.total, job.total);
    has("paid", x.paid, job.paid);
    has("due", x.due, job.due_amount);
    has("cost", x.cost, job.cost);
    has("pay", x.pay, payOf(job.payment));
    has("status", x.status, job.status);
    has("assignee", x.assignee, job.assignee);
  }
  for (const o of x.others ?? []) {
    const j = newest(after, o.customer);
    if (!j) {
      fails.push(`${o.customer}: no job found`);
      continue;
    }
    for (const [f, have] of [
      ["total", j.total],
      ["paid", j.paid],
      ["due", j.due_amount],
      ["cost", j.cost],
      ["status", j.status],
    ] as const) {
      const want = o[f];
      if (want !== undefined && want !== have)
        fails.push(`${o.customer} ${f}: want ${want}, got ${have}`);
    }
  }
  // the read-back must say the right amounts
  readBack ??= last;
  const spoken = digits(lineText(readBack?.reply ?? null));
  const speak = x.speak ?? (x.total && kind === "saved" ? [x.total] : []);
  for (const n of speak)
    if (!new RegExp(`(^|\\D)${n}(\\D|$)`).test(spoken))
      fails.push(`read-back does not say ${n}: "${readBack?.reply?.en ?? ""}"`);
  return {
    id: row.id,
    lang: row.lang,
    cat: row.cat,
    ok: fails.length === 0,
    fails,
    turns,
    got,
    want: x,
  };
}

// ---- run and report
const rows = ROWS.filter(
  (r) =>
    (!flag("--lang") || r.lang === flag("--lang")) &&
    (!flag("--cat") || r.cat === flag("--cat")) &&
    (!flag("--id") || r.id === flag("--id")) &&
    (!flag("--match") || new RegExp(flag("--match") as string).test(r.id)),
);
const pause = Number(flag("--pause") ?? (rules ? 0 : 1500));
console.log(
  `mode: ${rules ? "rules only" : `model (LLM_ORDER=${env.LLM_ORDER ?? "default"})`}; ${rows.length} rows`,
);
const results: Result[] = [];
for (const row of rows) {
  const r = await runRow(row).catch(
    (e) =>
      ({
        id: row.id,
        lang: row.lang,
        cat: row.cat,
        ok: false,
        fails: [`crash: ${(e as Error).message}`],
        turns: [],
        got: {},
        want: row.expect,
      }) as Result,
  );
  results.push(r);
  console.log(`${r.ok ? "ok  " : "FAIL"} ${r.id}${r.ok ? "" : `  ${r.fails.join("; ")}`}`);
  if (pause) await new Promise((res) => setTimeout(res, pause));
}
stop();

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const lat = results.flatMap((r) => r.turns.map((t) => t.ms)).sort((a, b) => a - b);
const q = (p: number) => lat[Math.min(lat.length - 1, Math.floor((p / 100) * lat.length))] ?? 0;
const turnsAll = results.flatMap((r) => r.turns);
const modelTurns = turnsAll.filter((t) => t.model).length;
const group = (key: (r: Result) => string) => {
  const g = new Map<string, Result[]>();
  for (const r of results) g.set(key(r), [...(g.get(key(r)) ?? []), r]);
  return [...g.entries()]
    .sort()
    .map(
      ([k, v]) =>
        `| ${k} | ${v.length} | ${v.filter((r) => r.ok).length} | ${pct(v.filter((r) => r.ok).length, v.length)} |`,
    );
};
const failKinds = new Map<string, number>();
for (const r of results)
  for (const f of r.fails)
    failKinds.set(
      f.split(":")[0]?.replace(/ \d+/, "") ?? f,
      (failKinds.get(f.split(":")[0]?.replace(/ \d+/, "") ?? f) ?? 0) + 1,
    );
const md = [
  `# E2E accuracy, ${rules ? "rules only" : "model"} mode`,
  "",
  `${results.filter((r) => r.ok).length}/${results.length} rows fully correct (${pct(results.filter((r) => r.ok).length, results.length)}). ${turnsAll.length} turns, ${modelTurns} answered by the model.`,
  `Latency per turn (server time to reply): p50 ${q(50)} ms, p95 ${q(95)} ms, max ${lat[lat.length - 1] ?? 0} ms.`,
  "",
  "| language | rows | ok | % |",
  "|---|---|---|---|",
  ...group((r) => r.lang),
  "",
  "| category | rows | ok | % |",
  "|---|---|---|---|",
  ...group((r) => r.cat),
  "",
  "## Failure kinds",
  "",
  ...[...failKinds.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `- ${k}: ${n}`),
  "",
  "## Failing rows",
  "",
  ...results
    .filter((r) => !r.ok)
    .flatMap((r) => [
      `### ${r.id} (${r.lang}/${r.cat})`,
      ...r.turns.map((t) => `- said "${t.say}" -> ${t.kind} (${t.ms} ms): ${t.reply}`),
      `- want ${JSON.stringify(r.want)}`,
      `- got ${JSON.stringify(r.got)}`,
      ...r.fails.map((f) => `- FAIL ${f}`),
      "",
    ]),
].join("\n");
mkdirSync(`${HERE}out`, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const base = `${HERE}out/e2e-${rules ? "rules" : "model"}-${stamp}`;
writeFileSync(
  `${base}.json`,
  JSON.stringify({ mode: rules ? "rules" : "model", p50: q(50), p95: q(95), results }, null, 1),
);
writeFileSync(`${base}.md`, md);
console.log(`\n${md.split("\n").slice(0, 3).join("\n")}\nreport: ${base}.md`);
process.exit(0);
