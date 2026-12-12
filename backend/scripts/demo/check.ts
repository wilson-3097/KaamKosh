// The demo check: the Latin script and the Devanagari script, each on its own fresh database at the fixed clock.
// Both always run, even when the first fails; both summaries print; the exit code is non-zero if either failed.
//
//   node scripts/demo/check.ts           rules alone (npm run demo:check)
//   node scripts/demo/check.ts --model   with the model (keys needed; npm run demo:check:model)
import { parseDemoNow } from "./fixture.ts";
import { runDemo, summary } from "./run.ts";

const model = process.argv.includes("--model");
let now: Date;
try {
  now = parseDemoNow();
} catch (e) {
  console.error((e as Error).message);
  process.exit(2);
}
console.log(`demo clock ${now.toISOString()}`);

const lines: string[] = [];
let bad = 0;
for (const deva of [false, true]) {
  const o = { deva, model };
  console.log(`\n=== ${deva ? "Devanagari" : "Latin"} script ===`);
  try {
    const r = await runDemo({ ...o, mode: "direct", now });
    const failed = r.checks.filter((c) => !c.ok);
    bad += failed.length;
    console.log(`nlu modes: ${JSON.stringify(r.modes)}; model calls: ${r.calls.length}`);
    lines.push(summary(r, o));
    for (const c of failed) lines.push(`  FAIL ${c.beat}: ${c.got}`);
  } catch (e) {
    bad++;
    lines.push(
      `${deva ? "Devanagari" : "Latin"} script did not finish: ${(e as Error).stack ?? e}`,
    );
  }
}
console.log(`\n${lines.join("\n")}`);
process.exit(bad ? 1 : 0);
