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

test("'har mahine' groups by month and names no period; 'pichhle 3 mahine' does", async () => {
  const { saysPeriod, readByRules } = await import("./askRules.ts");
  assert.equal(saysPeriod("Har mahine kitna bacha?"), false);
  assert.equal(saysPeriod("profit each month"), false);
  assert.equal(saysPeriod("pichhle 3 mahine ka hisaab"), true);
  assert.equal(
    readByRules("Har mahine kitna bacha?", { trade: "vehicle", shopKind: "team", customers: [] })
      .query?.group_by,
    "month",
  );
});
