// The generated-sentence ratchet: 2,000 job updates from scripts/accuracy/generate.ts (seed 2026), each with the
// meaning it was made from, read as decide() reads a typed sentence. accuracy.baseline.json lists, per sentence, the
// fields that are read wrong or not at all today; a field may only leave that list, never join it.
// After an improvement: UPDATE_ACCURACY=1 node --test src/say/accuracy.test.ts. The big run is `npm run accuracy:full`.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { gen } from "../../scripts/accuracy/generate.ts";
import { FIELDS, score } from "../../scripts/accuracy/score.ts";

const BASELINE = new URL("./accuracy.baseline.json", import.meta.url);
const N = 2000;
const SEED = 2026;

test("the generated sentences: nothing read right reads worse", () => {
  const now: Record<string, string[]> = {};
  for (let i = 0; i < N; i++) {
    const s = score(gen(SEED, i));
    const bad = FIELDS.filter((f) => s.marks[f] !== undefined && s.marks[f] !== "ok");
    if (bad.length) now[i] = bad;
  }
  if (process.env.UPDATE_ACCURACY === "1") {
    writeFileSync(BASELINE, `${JSON.stringify(now, null, 1)}\n`);
    return;
  }
  const base = JSON.parse(readFileSync(BASELINE, "utf8")) as Record<string, string[]>;
  const worse = Object.entries(now).flatMap(([i, bad]) => {
    const extra = bad.filter((f) => !(base[i] ?? []).includes(f));
    return extra.length ? [`${i}: ${extra.join(", ")}: ${gen(SEED, Number(i)).text}`] : [];
  });
  assert.deepEqual(worse, [], "these sentences now read worse");
  const better = Object.keys(base).filter((i) => (now[i] ?? []).length < (base[i] ?? []).length);
  assert.deepEqual(
    better,
    [],
    "these read better: run UPDATE_ACCURACY=1 node --test src/say/accuracy.test.ts to take them in",
  );
  // the floor of the whole sample, so the list cannot quietly grow by edits to the baseline
  assert.ok(
    Object.keys(now).length <= 0.06 * N,
    `${Object.keys(now).length} of ${N} read with a fault`,
  );
});
