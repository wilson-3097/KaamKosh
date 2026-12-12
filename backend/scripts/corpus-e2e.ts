// Run: node --env-file=.env backend/scripts/corpus-e2e.ts --sample 60 [--lang kn] [--cat payment] [--order gemini,groq]
//        [--pause 4000] [--out file.json] [--rules]    (--rules: no model, the rules alone)
// The CURRENT backend over a fresh in-memory database for every sentence (never a DATABASE_URL), the real model
// providers named in the environment. Prints only what the app answers: no key, no URL. A model that is rate limited or
// capped falls back to the rules and the row says so (mode), so a fall-back is never read as a regression.
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type CorpusRow, judge } from "../src/say/corpusEval.ts";
import type { Understood } from "../src/say/types.ts";

const args = process.argv.slice(2);
const flag = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const sample = Number(flag("--sample") ?? 40);
const pause = Number(flag("--pause") ?? 4000);
const rulesOnly = args.includes("--rules");
if (flag("--order")) process.env.LLM_ORDER = flag("--order");
if (rulesOnly)
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "LLM_API_KEY"])
    delete process.env[k];

const R = new URL("../src", import.meta.url).pathname;
const { connectTest } = await import(`${R}/db.ts`);
const { buildApp } = await import(`${R}/app.ts`);
const { seedIfEmpty } = await import(`${R}/seed.ts`);
const { backends } = await import(`${R}/llm.ts`);
console.log(
  "model providers:",
  backends(process.env)
    .map((b: { id: string }) => b.id)
    .join(", ") || "none",
);

const dir = new URL("../src/say/corpus", import.meta.url).pathname;
const all: (CorpusRow & { cat: string })[] = [];
for (const f of readdirSync(dir)
  .filter((x) => x.endsWith(".json"))
  .sort())
  for (const r of JSON.parse(readFileSync(join(dir, f), "utf8")) as CorpusRow[])
    all.push({ ...r, cat: basename(f).split(".")[0] ?? "" });
let pool = all.filter(
  (r) =>
    (!flag("--lang") || r.lang === flag("--lang")) && (!flag("--cat") || r.cat === flag("--cat")),
);
// an even spread over language and category, in a fixed order
const key = (r: CorpusRow & { cat: string }) => `${r.lang}/${r.cat}`;
const groups = new Map<string, typeof pool>();
for (const r of pool) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);
const picked: typeof pool = [];
for (let round = 0; picked.length < sample && round < 1000; round++)
  for (const g of groups.values()) {
    const r = g[round];
    if (r && picked.length < sample) picked.push(r);
  }
pool = picked;

const now = () => new Date("2026-11-28T06:30:00.000Z");
const results: Record<string, unknown>[] = [];
const tally = { n: 0, ok: 0, wrong: 0, missed: 0, model: 0, rules: 0, saved: 0 };
const ms: number[] = [];

for (const row of pool) {
  const db = await connectTest();
  await seedIfEmpty(db, now(), 1);
  const app = buildApp({ db, now, env: process.env, fetch });
  await app.ready();
  const [mobile, otp] = row.ctx === "team" ? ["9000000002", "222222"] : ["9000000001", "111111"];
  const login = await app.inject({ method: "POST", url: "/api/login", payload: { mobile, otp } });
  const token = (JSON.parse(login.body) as { token: string }).token;
  const boundary = "xx";
  const fields = {
    client_id: randomUUID(),
    screen: "jobs",
    source: "device_speech",
    text: row.text,
  };
  const payload =
    Object.entries(fields)
      .map(
        ([n, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${n}"\r\n\r\n${v}\r\n`,
      )
      .join("") + `--${boundary}--\r\n`;
  const t0 = performance.now();
  const res = await app.inject({
    method: "POST",
    url: "/api/say",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": `multipart/form-data; boundary=${boundary}`,
    },
    payload,
  });
  const took = Math.round(performance.now() - t0);
  const j = JSON.parse(res.body);
  const trace = (
    await db.query("SELECT read, checked FROM say_trace ORDER BY id DESC LIMIT 1")
  )[0] as { read: unknown; checked: unknown } | undefined;
  const parsed = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as Understood | null;
  const u = parsed(trace?.checked) ?? parsed(trace?.read);
  const v = u ? judge(row, u) : { ok: false, wrong: ["no reading"], missed: [] as string[] };
  const model = String(j.mode?.nlu) === "model";
  tally.n++;
  if (v.ok) tally.ok++;
  else if (v.wrong.length) tally.wrong++;
  else tally.missed++;
  model ? tally.model++ : tally.rules++;
  if (j.card?.kind === "saved") tally.saved++;
  ms.push(took);
  results.push({
    id: row.id,
    lang: row.lang,
    cat: row.cat,
    text: row.text,
    mode: j.mode?.nlu,
    card: j.card?.kind,
    ms: took,
    nlu_ms: j.ms?.nlu,
    ok: v.ok,
    wrong: v.wrong,
    missed: v.missed,
    expect: row.expect,
  });
  const flagMark = v.ok ? "ok    " : v.wrong.length ? "WRONG " : "missed";
  console.log(
    `${flagMark} ${row.id} [${j.mode?.nlu}/${j.card?.kind}] ${took}ms  ${row.text.slice(0, 70)}${v.ok ? "" : `  -> ${[...v.wrong, ...v.missed].join("; ")}`}`,
  );
  await db.close?.();
  if (!rulesOnly && pause > 0) await new Promise((r) => setTimeout(r, pause));
}
ms.sort((a, b) => a - b);
const pct = (p: number) => ms[Math.min(ms.length - 1, Math.floor((p / 100) * ms.length))];
console.log(
  `\n${tally.n} sentences: ok ${tally.ok}, wrong ${tally.wrong}, missed ${tally.missed}; model ${tally.model}, rules ${tally.rules}; saved ${tally.saved}`,
);
console.log(`latency ms: p50 ${pct(50)}, p95 ${pct(95)}, max ${ms[ms.length - 1]}`);
if (flag("--out")) writeFileSync(flag("--out") as string, JSON.stringify(results, null, 1));
process.exit(0);
