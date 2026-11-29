import assert from "node:assert/strict";
import { test } from "node:test";
import { daySaid } from "./askRules.ts";

test("a day said with its month is that day alone, in either order, and a day ahead is last year's", () => {
  const day = (text: string) => daySaid(text, "2026-11-29");
  const one = (d: string) => ({ kind: "range", from: d, to: d });
  assert.deepEqual(day("How much did I earn on 27th of November?"), one("2026-11-27"));
  assert.deepEqual(day("earned on November 26"), one("2026-11-26"));
  assert.deepEqual(day("27 नवंबर को कितना कमाया"), one("2026-11-27"));
  assert.deepEqual(day("kitna kamaya 5 december ko"), one("2025-12-05"));
  assert.equal(day("how much in November"), null);
});
