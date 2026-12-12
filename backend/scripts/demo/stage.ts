// Stage check: ten runs of each script (Latin, Devanagari) on a fresh database at the fixed clock. Every line goes in
// the way the app sends speech (hold, then POST /api/held/:id/commit; a review-required line is committed as the
// user's Save tap would), then the same client_id is sent once more: it must answer the same and add no rows.
// What each line returned and the row counts must be identical across the ten runs, or this exits non-zero.
//
//   node scripts/demo/stage.ts          (npm run demo:stage:check; rules alone, no keys)
import { parseDemoNow } from "./fixture.ts";
import { type RunResult, runDemo } from "./run.ts";

const RUNS = 10;
let now: Date;
try {
  now = parseDemoNow();
} catch (e) {
  console.error((e as Error).message);
  process.exit(2);
}
console.log(`demo clock ${now.toISOString()}, ${RUNS} runs per script`);

type Row = {
  script: string;
  runs: number;
  checks: string;
  replay: string;
  review: number;
  identical: string;
  rows: string;
  ok: boolean;
};
const table: Row[] = [];
const notes: string[] = [];

for (const deva of [false, true]) {
  const script = deva ? "Devanagari" : "Latin";
  const results: RunResult[] = [];
  const t0 = Date.now();
  for (let i = 0; i < RUNS; i++) {
    try {
      results.push(await runDemo({ deva, model: false, mode: "stage", now, quiet: true }));
    } catch (e) {
      notes.push(`${script} run ${i + 1} did not finish: ${(e as Error).stack ?? e}`);
    }
  }
  const sig = (r: RunResult) => JSON.stringify({ trace: r.trace, totals: r.totals });
  const first = results[0];
  const differing = results.filter((r) => first && sig(r) !== sig(first)).length;
  if (first && differing)
    for (const [i, r] of results.entries()) {
      if (sig(r) === sig(first)) continue;
      const a = first.trace;
      const b = r.trace;
      for (const [k, t] of b.entries())
        if (JSON.stringify(t) !== JSON.stringify(a[k]))
          notes.push(
            `${script} run ${i + 1}, ${t.id}: ${JSON.stringify(t)} vs run 1 ${JSON.stringify(a[k])}`,
          );
    }
  const passed = results.map((r) => r.checks.filter((c) => c.ok).length);
  const total = first?.checks.length ?? 0;
  const allPass = results.length === RUNS && passed.every((n) => n === total);
  for (const [i, r] of results.entries())
    for (const c of r.checks.filter((x) => !x.ok))
      if (i === 0 || notes.length < 20)
        notes.push(`${script} run ${i + 1} FAIL ${c.beat}: ${c.got}`);
  const replays = results.flatMap((r) => r.trace.filter((t) => t.replay !== "n/a"));
  const replayOk = replays.filter((t) => t.replay === "same").length;
  const review = (first?.trace ?? []).filter((t) => t.review).length;
  const ok = allPass && differing === 0 && replayOk === replays.length && results.length === RUNS;
  table.push({
    script,
    runs: results.length,
    checks: `${Math.min(...passed, total)}/${total}`,
    replay: `${replayOk}/${replays.length}`,
    review,
    identical:
      differing === 0 && results.length
        ? `yes (${results.length}/${RUNS})`
        : `NO (${differing} differ)`,
    rows: first
      ? `job ${first.totals.job}, update ${first.totals.job_update}, item ${first.totals.job_item}, customer ${first.totals.customer}`
      : "-",
    ok,
  });
  console.log(`${script}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

console.log(
  "\nscript       runs  checks(min)  replays same  review-held  identical      final row counts",
);
for (const r of table)
  console.log(
    `${r.script.padEnd(12)} ${String(r.runs).padEnd(5)} ${r.checks.padEnd(12)} ${r.replay.padEnd(13)} ${String(r.review).padEnd(12)} ${r.identical.padEnd(14)} ${r.rows}  ${r.ok ? "OK" : "FAIL"}`,
  );
for (const n of notes.slice(0, 30)) console.log(n);
const ok = table.length === 2 && table.every((r) => r.ok);
console.log(ok ? "\nstage check: OK" : "\nstage check: FAILED");
process.exit(ok ? 0 : 1);
