import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LOGIN_BAD,
  LOGIN_WAIT,
  REPLY_22,
  REPLY_23,
  SIGNUP_BAD_CODE,
  SIGNUP_TAKEN,
} from "./strings.ts";
import { TRADES } from "./trades.ts";

const DEVANAGARI = /[ऀ-ॿ]/;

test("replies 22 and 23 and the login line have the English of the v2 screens (E3, E5, A3)", () => {
  assert.equal(REPLY_22.en, "No network.");
  assert.equal(REPLY_23.en, "No microphone here. Type instead.");
  // kn, bn, ta, mr, te are checked in backend/src/say/localise.test.ts; this compares the two original languages.
  assert.deepEqual({ hi: LOGIN_BAD.hi, en: LOGIN_BAD.en }, { hi: "ओटीपी गलत है", en: "Wrong OTP" });
});

test("every string has Devanagari-only Hindi and non-empty English", () => {
  for (const line of [REPLY_22, REPLY_23, LOGIN_BAD, LOGIN_WAIT]) {
    assert.match(line.hi, DEVANAGARI);
    assert.doesNotMatch(line.hi, /[A-Za-z]/);
    assert.ok(line.en.length > 0);
  }
});

test("sign-up lines and trade labels have Hindi with no Latin letters", () => {
  for (const line of [SIGNUP_TAKEN, SIGNUP_BAD_CODE, ...TRADES.map((t) => t.label)]) {
    assert.match(line.hi, DEVANAGARI);
    assert.doesNotMatch(line.hi, /[A-Za-z]/);
    assert.ok(line.en.length > 0);
  }
});
