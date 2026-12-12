// Run: node backend/scripts/accuracy/saved.ts [--n 300] [--seed 7] [--family task_costs,correction] [--show 15]
//      node --env-file=.env backend/scripts/accuracy/saved.ts --model --n 150 --pause 3000   (real model providers)
// The generated sentences through the whole app (POST /api/say over an in-process Postgres, never a DATABASE_URL), as
// Imran the solo owner, held (hold=true: read back, never saved), and the job the save would make compared with the
// truth: the total, what is paid, the cost, the profit, the status, the customer. Only sentences naming a customer the
// seed does not have, so each makes a fresh job, and no longer than the app takes (300 characters). Without --model
// every key is removed and the rules read, as in the big run; with it the providers in the environment read (a
// rate-limited one falls back to the rules: the mode column says which read each sentence). Prints no key, no URL.
import { randomUUID } from "node:crypto";
import { buildApp } from "../../src/app.ts";
import { MAX_TEXT_CHARS } from "../../src/config.ts";
import { connectTest } from "../../src/db.ts";
import { sameLoose } from "../../src/say/names.ts";
import { seedIfEmpty } from "../../src/seed.ts";
import { gen, type Row } from "./generate.ts";

const a = process.argv.slice(2);
const flag = (k: string, d: string) => (a.includes(k) ? (a[a.indexOf(k) + 1] as string) : d);
const n = Number(flag("--n", "300"));
const seed = Number(flag("--seed", "7"));
const families = flag("--family", "").split(",").filter(Boolean);
const model = a.includes("--model");
const pause = Number(flag("--pause", model ? "3000" : "0"));
if (!model)
  for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "LLM_API_KEY"])
    delete process.env[k];

const SEEDED = /sharma|gupta|mehta|yadav|verma|khan|bose|nair|rao/i;
const rows: Row[] = [];
for (let i = 0; rows.length < n && i < n * 100; i++) {
  const r = gen(seed, i);
  const name = r.truth.customer?.[0] ?? "";
  if (
    r.truth.customer &&
    !SEEDED.test(name) &&
    Array.from(r.text).length <= MAX_TEXT_CHARS &&
    (!families.length || families.includes(r.family))
  )
    rows.push(r);
}

let clock = new Date("2026-11-28T06:30:00.000Z").getTime();
const now = () => new Date(clock);
const db = await connectTest();
await seedIfEmpty(db, now(), 1);
const app = buildApp({ db, now, env: process.env, fetch });
await app.ready();
const say = async (token: string, text: string) => {
  const b = "xx";
  const fields = { client_id: randomUUID(), screen: "jobs", source: "typed", text, hold: "true" };
  const payload = `${Object.entries(fields)
    .map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)
    .join("")}--${b}--\r\n`;
  const res = await app.inject({
    method: "POST",
    url: "/api/say",
    headers: {
      "content-type": `multipart/form-data; boundary=${b}`,
      authorization: `Bearer ${token}`,
    },
    payload,
  });
  return JSON.parse(res.body);
};

const tally: Record<string, { n: number; ok: number }> = {};
const modes: Record<string, number> = {};
const bad: string[] = [];
const mark = (f: string, ok: boolean) => {
  tally[f] ??= { n: 0, ok: 0 };
  const t = tally[f];
  t.n++;
  if (ok) t.ok++;
};
for (const r of rows) {
  clock += 120_000; // past the login and say limits
  const login = await app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile: "9000000001", otp: "111111" },
  });
  const token = (JSON.parse(login.body) as { token: string }).token;
  const res = await say(token, r.text);
  const mode = String(res.mode?.nlu ?? "?");
  modes[mode] = (modes[mode] ?? 0) + 1;
  if (pause) await new Promise((ok) => setTimeout(ok, pause));
  const card = res.card;
  const t = r.truth;
  if (card?.kind !== "saved") {
    mark("saved", false);
    bad.push(
      `[${r.lang}/${r.family}/${mode}] ${r.text}\n   not saved: ${card?.kind} ${res.reply?.en ?? res.error ?? ""}`,
    );
    continue;
  }
  mark("saved", true);
  const j = card.job;
  const want = {
    // an advance with no bill: the app shows what came in as the bill until one is said (recompute.ts)
    total: t.amount ?? t.paid ?? 0,
    paid: t.paid ?? 0,
    cost: t.parts_cost ?? 0,
    profit: t.parts_cost !== null ? (t.amount ?? t.paid ?? 0) - t.parts_cost : null,
  };
  const got = { total: j.total, paid: j.paid, cost: j.cost, profit: j.profit };
  const miss: string[] = [];
  for (const k of ["total", "paid", "cost", "profit"] as const) {
    mark(k, want[k] === got[k]);
    if (want[k] !== got[k]) miss.push(`${k} want ${want[k]} got ${got[k]}`);
  }
  if (t.status !== null && t.status !== "completed") {
    mark("status", j.status === t.status);
    if (j.status !== t.status) miss.push(`status want ${t.status} got ${j.status}`);
  }
  // "Dipak bhai" for दीपक भाई is a spelling of the same name: the same sound counts
  const bare = (s: string) => s.replace(/\s*(ji|sahab|bhai|जी|साहब|भाई)$/i, "");
  const okWho = t.customer?.some((c) => sameLoose(bare(j.customer ?? ""), bare(c))) ?? false;
  mark("customer", okWho);
  if (!okWho) miss.push(`customer want ${t.customer?.[0]} got ${j.customer}`);
  if (miss.length) bad.push(`[${r.lang}/${r.family}/${mode}] ${r.text}\n   ${miss.join("; ")}`);
}
console.log(
  `${rows.length} sentences through POST /api/say (hold), read by: ${JSON.stringify(modes)}`,
);
for (const [f, c] of Object.entries(tally))
  console.log(`  ${f.padEnd(9)} ${((100 * c.ok) / c.n).toFixed(1).padStart(5)}%  (${c.ok}/${c.n})`);
console.log(`\n${bad.length} sentences with a difference:`);
for (const b of bad.slice(0, Number(flag("--show", "15")))) console.log(b);
process.exit(0);
