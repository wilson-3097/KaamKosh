// Run: node backend/scripts/accuracy/run.ts [--n 5000] [--seed 7] [--workers 8] [--out report.md]
// Generates N sentences with known meaning, reads each the way the app reads a typed sentence with no model, and writes
// accuracy per field, language, family and noise, and the failure clusters (the slot phrasings and noise that fail most)
// with examples, to report.md beside this file; every failure example goes to failures.json (gitignored).
import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { gen } from "./generate.ts";
import { FIELDS, type Field, passes, score } from "./score.ts";

type Cell = { n: number; ok: number; missed: number; wrong: number };
type Stats = {
  n: number;
  /** "axis|key|field" -> counts; field "ALL" is the whole sentence (money, customer, status), "ALL+work" adds the work text */
  cells: Record<string, Cell>;
  /** "tag|field" -> failures, and "tag" -> sentences */
  tagFail: Record<string, number>;
  tagN: Record<string, number>;
  /** "field|tag" -> a few examples */
  ex: Record<string, string[]>;
  failures: unknown[];
};

const FAIL_CAP = 20000;

function work(seed: number, from: number, to: number): Stats {
  const s: Stats = { n: 0, cells: {}, tagFail: {}, tagN: {}, ex: {}, failures: [] };
  const add = (key: string, m: "ok" | "missed" | "wrong") => {
    s.cells[key] ??= { n: 0, ok: 0, missed: 0, wrong: 0 };
    const c = s.cells[key];
    c.n++;
    c[m]++;
  };
  for (let i = from; i < to; i++) {
    const row = gen(seed, i);
    const sc = score(row);
    s.n++;
    const axes = [
      ["all", "all"],
      ["lang", row.lang],
      ["family", row.family],
      ["noise", row.noisy ? "noisy" : "clean"],
    ];
    const strict = passes(sc);
    const full = passes(sc, FIELDS);
    const wrongAny = Object.values(sc.marks).includes("wrong");
    for (const [a, k] of axes) {
      for (const f of FIELDS) if (sc.marks[f]) add(`${a}|${k}|${f}`, sc.marks[f]);
      add(`${a}|${k}|ALL`, strict ? "ok" : wrongAny ? "wrong" : "missed");
      add(`${a}|${k}|ALL+work`, full ? "ok" : wrongAny ? "wrong" : "missed");
    }
    for (const t of row.tags) s.tagN[t] = (s.tagN[t] ?? 0) + 1;
    const bad = FIELDS.filter((f) => sc.marks[f] && sc.marks[f] !== "ok");
    for (const f of bad)
      for (const t of row.tags) {
        const k = `${t}|${f}`;
        s.tagFail[k] = (s.tagFail[k] ?? 0) + 1;
        s.ex[`${f}|${t}`] ??= [];
        const ex = s.ex[`${f}|${t}`];
        if (ex.length < 2)
          ex.push(
            `[${row.lang}/${row.family}] ${row.text}  =>  ${f}: want ${JSON.stringify(want(row, f))}, got ${JSON.stringify(f in sc.got ? sc.got[f] : sc.got.intent)}`,
          );
      }
    if (bad.length && s.failures.length < FAIL_CAP)
      s.failures.push({
        id: row.id,
        lang: row.lang,
        family: row.family,
        text: row.text,
        bad,
        truth: row.truth,
        got: sc.got,
        tags: row.tags,
      });
  }
  return s;
}

function want(row: ReturnType<typeof gen>, f: Field): unknown {
  if (f === "intent") return "update_job";
  if (f === "work") return row.truth.nouns.map((x) => x[0]);
  if (f === "customer") return row.truth.customer?.[0] ?? null;
  return row.truth[f];
}

function merge(all: Stats[]): Stats {
  const s: Stats = { n: 0, cells: {}, tagFail: {}, tagN: {}, ex: {}, failures: [] };
  for (const x of all) {
    s.n += x.n;
    for (const [k, c] of Object.entries(x.cells)) {
      s.cells[k] ??= { n: 0, ok: 0, missed: 0, wrong: 0 };
      const d = s.cells[k];
      d.n += c.n;
      d.ok += c.ok;
      d.missed += c.missed;
      d.wrong += c.wrong;
    }
    for (const [k, v] of Object.entries(x.tagFail)) s.tagFail[k] = (s.tagFail[k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.tagN)) s.tagN[k] = (s.tagN[k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.ex)) s.ex[k] = [...(s.ex[k] ?? []), ...v].slice(0, 2);
    s.failures.push(...x.failures.slice(0, FAIL_CAP - s.failures.length));
  }
  return s;
}

const pct = (c: Cell | undefined) => (c ? `${((100 * c.ok) / c.n).toFixed(2)}` : "");

function report(s: Stats, seed: number, ms: number): string {
  const out: string[] = [];
  const cols: (Field | "ALL" | "ALL+work")[] = ["ALL", "ALL+work", ...FIELDS];
  out.push(
    "# Sentence reader accuracy (rules path, no model)",
    "",
    `N = ${s.n} generated sentences, seed ${seed}, ${(ms / 1000).toFixed(1)} s. Read as \`decide()\` reads a typed sentence: \`moneyWords(devaEnglish(text))\`, \`parse\`, \`check\` (solo shop). Generator: \`scripts/accuracy/generate.ts\`.`,
    "",
    "ALL is the share of sentences with every money field, the customer and the status right; ALL+work adds the work text (names each task, no amounts in it). Cells are % ok; a field is counted only where the sentence gives it.",
    "",
  );
  for (const axis of ["all", "lang", "family", "noise"]) {
    const keys = [
      ...new Set(
        Object.keys(s.cells)
          .filter((k) => k.startsWith(`${axis}|`))
          .map((k) => k.split("|")[1] as string),
      ),
    ].sort();
    out.push(
      `## By ${axis}`,
      "",
      `| ${axis} | n | ${cols.join(" | ")} |`,
      `|${"---|".repeat(cols.length + 2)}`,
    );
    for (const k of keys)
      out.push(
        `| ${k} | ${s.cells[`${axis}|${k}|ALL`]?.n ?? 0} | ${cols.map((c) => pct(s.cells[`${axis}|${k}|${c}`])).join(" | ")} |`,
      );
    out.push("");
  }
  out.push(
    "## Wrong saves vs asks (all sentences)",
    "",
    "| field | ok | missed (asks) | wrong (bad save) |",
    "|---|---|---|---|",
  );
  for (const f of ["ALL", ...FIELDS]) {
    const c = s.cells[`all|all|${f}`];
    if (c) out.push(`| ${f} | ${c.ok} | ${c.missed} | ${c.wrong} |`);
  }
  out.push(
    "",
    "## Top failure clusters",
    "",
    "A cluster is one slot phrasing or noise kind; its rate is the share of sentences with it whose field failed. Support at least 0.2% of N.",
    "",
  );
  const min = Math.max(20, s.n * 0.002);
  const rows = Object.entries(s.tagFail)
    .map(([k, v]) => {
      const [tag, field] = k.split("|") as [string, string];
      return { tag, field, fails: v, n: s.tagN[tag] ?? 1, rate: v / (s.tagN[tag] ?? 1) };
    })
    .filter((r) => r.n >= min && r.rate >= 0.01)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 40);
  for (const r of rows) {
    out.push(`- **${r.field}** on \`${r.tag}\`: ${(100 * r.rate).toFixed(1)}% of ${r.n}`);
    for (const e of s.ex[`${r.field}|${r.tag}`] ?? []) out.push(`  - ${e}`);
  }
  return `${out.join("\n")}\n`;
}

if (isMainThread) {
  const a = process.argv.slice(2);
  const flag = (k: string, d: string) => (a.includes(k) ? (a[a.indexOf(k) + 1] as string) : d);
  const n = Number(flag("--n", "5000"));
  const seed = Number(flag("--seed", "7"));
  const workers = Math.min(
    Number(flag("--workers", String(Math.max(1, availableParallelism() - 1)))),
    Math.ceil(n / 500),
  );
  const here = new URL(".", import.meta.url).pathname;
  const outFile = flag("--out", `${here}report.md`);
  const t0 = performance.now();
  const step = Math.ceil(n / workers);
  const parts = await Promise.all(
    Array.from(
      { length: workers },
      (_, w) =>
        new Promise<Stats>((ok, fail) => {
          const wk = new Worker(new URL(import.meta.url), {
            workerData: { seed, from: w * step, to: Math.min(n, (w + 1) * step) },
          });
          wk.once("message", ok);
          wk.once("error", fail);
        }),
    ),
  );
  const s = merge(parts);
  const ms = performance.now() - t0;
  writeFileSync(outFile, report(s, seed, ms));
  writeFileSync(
    outFile.replace(/report[^/]*\.md$/, "failures.json"),
    JSON.stringify(s.failures, null, 0),
  );
  const c = s.cells;
  console.log(
    `N ${s.n} in ${(ms / 1000).toFixed(1)}s: ALL ${pct(c["all|all|ALL"])}%  ALL+work ${pct(c["all|all|ALL+work"])}%  -> ${outFile}`,
  );
  for (const f of FIELDS)
    console.log(
      `  ${f.padEnd(11)} ${pct(c[`all|all|${f}`]).padStart(6)}%  wrong ${c[`all|all|${f}`]?.wrong ?? 0}`,
    );
} else {
  const { seed, from, to } = workerData as { seed: number; from: number; to: number };
  parentPort?.postMessage(work(seed, from, to));
}
