// The money stress set (moneyStress.ts) on the rules path: no sentence may save a wrong amount, and the share read
// right may not fall below what it was when the set was written.
import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./checks.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { SOLO_CTX } from "./fixtures.ts";
import { mark, STRESS } from "./moneyStress.ts";
import { moneyWords } from "./moneyWords.ts";
import { parse } from "./parser.ts";

export function readRules(text: string) {
  const t = moneyWords(devaEnglish(text));
  const c = check(parse(t, SOLO_CTX), t, SOLO_CTX);
  return "u" in c ? c.u : null;
}

test("money stress set, rules: no wrong save", () => {
  const marks = STRESS.map((c) => ({ c, m: mark(readRules(c.text), c.want) }));
  const wrong = marks.filter((x) => x.m === "wrong").map((x) => x.c.text);
  assert.deepEqual(wrong, []);
  const pass = marks.filter((x) => x.m === "pass").length;
  assert.ok(pass >= PASS_FLOOR, `${pass} of ${STRESS.length} read right, floor ${PASS_FLOOR}`);
});

const PASS_FLOOR = 70;
