import assert from "node:assert/strict";
import { test } from "node:test";
import { devaEnglish } from "./devaEnglish.ts";

test("English words written in Devanagari go back to Latin; Hindi and Latin stay", () => {
  assert.equal(devaEnglish("हाउ मैनी जॉब्स अरे ओपन टुडे"), "how many jobs are open today");
  assert.equal(devaEnglish("शर्मा जी का पंखा ठीक किया"), "शर्मा जी का fan ठीक किया");
  assert.equal(devaEnglish("Sharma ji 500 liye"), "Sharma ji 500 liye");
});

test("words that are Hindi too turn English only in a sentence spoken in English", () => {
  assert.equal(
    devaEnglish("आई वेंट टू राठौर जी'एस हाउस फिक्स्ड हिस फैन विच कॉस्ट मी 200 एंड आई चार्ज्ड हिम 400"),
    "I went to राठौर जी house fixed his fan which cost me 200 and I charged him 400",
  );
  // Hindi with English nouns: "में" stays "in", "आई" stays "came"
  assert.equal(devaEnglish("दुकान में टीवी आई"), "दुकान में TV आई");
});
