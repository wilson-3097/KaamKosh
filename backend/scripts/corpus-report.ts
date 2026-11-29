// Run: node backend/scripts/corpus-report.ts [corpus dir] [--list wrong|missed] [--lang kn] [--cat payment]
// The rules and checks over every corpus row: pass rate by language, style and category, and what is wrong or missed.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type CorpusRow, judge, readRow } from "../src/say/corpusEval.ts";

const args = process.argv.slice(2);
const flag = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const dir =
  args.find(
    (a) =>
      !a.startsWith("--") &&
      !Object.values({ l: flag("--list"), g: flag("--lang"), c: flag("--cat") }).includes(a),
  ) ?? new URL("../src/say/corpus", import.meta.url).pathname;
const only = { list: flag("--list"), lang: flag("--lang"), cat: flag("--cat") };

type Tally = { n: number; ok: number; wrong: number; missed: number };
const tally = (): Tally => ({ n: 0, ok: 0, wrong: 0, missed: 0 });
const by: Record<string, Record<string, Tally>> = { lang: {}, style: {}, cat: {} };
const listed: string[] = [];
const total = tally();
for (const f of readdirSync(dir)
  .filter((x) => x.endsWith(".json"))
  .sort()) {
  const cat = basename(f).split(".")[0] ?? "";
  for (const row of JSON.parse(readFileSync(join(dir, f), "utf8")) as CorpusRow[]) {
    if (only.lang && row.lang !== only.lang) continue;
    if (only.cat && cat !== only.cat) continue;
    const v = judge(row, readRow(row));
    for (const [axis, key] of [
      ["lang", row.lang],
      ["style", row.style],
      ["cat", cat],
    ] as const) {
      by[axis][key] ??= tally();
      const t = by[axis][key] as Tally;
      t.n++;
      if (v.ok) t.ok++;
      else if (v.wrong.length) t.wrong++;
      else t.missed++;
    }
    total.n++;
    if (v.ok) total.ok++;
    else if (v.wrong.length) total.wrong++;
    else total.missed++;
    if (
      (only.list === "wrong" && v.wrong.length) ||
      (only.list === "missed" && !v.wrong.length && v.missed.length)
    )
      listed.push(
        `${row.id} [${row.lang}/${row.style}] ${row.text}\n    ${[...v.wrong, ...v.missed].join("; ")}`,
      );
  }
}
const line = (k: string, t: Tally) =>
  `${k.padEnd(18)} ${String(t.n).padStart(5)}  ok ${((100 * t.ok) / t.n).toFixed(1).padStart(5)}%  wrong ${String(t.wrong).padStart(4)}  missed ${String(t.missed).padStart(4)}`;
console.log(line("ALL", total));
for (const axis of ["lang", "cat", "style"]) {
  console.log(`-- by ${axis}`);
  for (const [k, t] of Object.entries(by[axis] ?? {}).sort()) console.log(line(k, t));
}
if (listed.length) console.log(`\n${listed.length} rows:\n${listed.join("\n")}`);
