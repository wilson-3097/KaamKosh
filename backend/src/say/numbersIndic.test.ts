// Amounts said in Kannada, Bengali and Tamil words: 471 phrases written for the sheets (a shopkeeper's ways of saying
// a sum, with case endings, speech-recogniser spellings, half and quarter forms), each read as exactly one amount.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findNumbers, tokenize } from "./numbers.ts";

const PHRASES = JSON.parse(
  readFileSync(new URL("./corpus-numbers/phrases.json", import.meta.url), "utf8"),
) as Record<string, [string, number][]>;

for (const [lang, rows] of Object.entries(PHRASES))
  test(`${lang}: every amount phrase is read as its one amount`, () => {
    for (const [text, value] of rows)
      assert.deepEqual(
        findNumbers(tokenize(text).tokens).map((n) => n.value),
        [value],
        text,
      );
  });

test("an ordinary word that is also a number is an amount only beside a unit or a rupee word", () => {
  const read = (t: string) => findNumbers(tokenize(t).tokens).map((n) => n.value);
  assert.deepEqual(read("ஒரு ரூபாய்"), [1]);
  assert.deepEqual(read("ஒரு ஆயிரம்"), [1000]);
  assert.deepEqual(read("ஒரு வேலை"), []);
});
