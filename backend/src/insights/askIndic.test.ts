// 344 questions in Kannada, Bengali and Tamil (written with the word sheets): each is read to its measure, period and
// grouping, and a question with no measure is "other".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { type RulesCtx, readByRules } from "./askRules.ts";

const TESTS = JSON.parse(
  readFileSync(new URL("./hisaabIndic.tests.json", import.meta.url), "utf8"),
) as Record<string, [string, string | null, string | null, string | null][]>;
const CTX: RulesCtx = { trade: "mechanic", shopKind: "team", customers: [] };

for (const [lang, rows] of Object.entries(TESTS))
  test(`${lang}: Hisaab questions are read to their measure, period and grouping`, () => {
    const bad: string[] = [];
    for (const [text, measure, period, group] of rows) {
      // only questions written in the language's own letters: Latin spellings of these languages are left to the model
      const latin = (text.match(/[a-z]/gi) ?? []).length;
      if (latin > (text.match(/\p{L}/gu) ?? []).length / 2) continue;
      const r = readByRules(text, CTX);
      const q = r.query;
      const got = r.kind === "insight" ? (q?.measures[0] ?? null) : null;
      const gotPeriod =
        q?.period?.kind === "named"
          ? q.period.name
          : q?.period
            ? `${q.period.kind}:${q.period.kind === "month" ? q.period.month : ""}`
            : null;
      if (got !== measure) bad.push(`${text} -> measure ${got}, want ${measure}`);
      else if (measure !== null && period !== null && gotPeriod !== period)
        bad.push(`${text} -> period ${gotPeriod}, want ${period}`);
      else if (measure !== null && group !== null && q?.group_by !== group)
        bad.push(`${text} -> group ${q?.group_by}, want ${group}`);
    }
    assert.deepEqual(bad, [], `${bad.length} misread`);
  });
