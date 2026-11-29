import assert from "node:assert/strict";
import { test } from "node:test";
import { devaEnglish } from "./devaEnglish.ts";

test("English words written in Devanagari go back to Latin; Hindi and Latin stay", () => {
  assert.equal(devaEnglish("हाउ मैनी जॉब्स अरे ओपन टुडे"), "how many jobs are open today");
  assert.equal(devaEnglish("शर्मा जी का पंखा ठीक किया"), "शर्मा जी का fan ठीक किया");
  assert.equal(devaEnglish("Sharma ji 500 liye"), "Sharma ji 500 liye");
});
