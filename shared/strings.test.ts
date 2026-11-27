import assert from "node:assert/strict";
import { test } from "node:test";
import { LOGIN_BAD, LOGIN_WAIT, REPLY_22, REPLY_23 } from "./strings.ts";

const DEVANAGARI = /[ऀ-ॿ]/;

test("replies 22 and 23 have the English of the design", () => {
  assert.equal(REPLY_22.en, "No network. Retry, or type.");
  assert.equal(REPLY_23.en, "No microphone here. Type instead.");
});

test("every string has Devanagari Hindi and non-empty English", () => {
  for (const line of [REPLY_22, REPLY_23, LOGIN_BAD, LOGIN_WAIT]) {
    assert.match(line.hi, DEVANAGARI);
    assert.ok(line.en.length > 0);
  }
});
