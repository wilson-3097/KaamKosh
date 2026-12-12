// A few whole sentences per language (Kannada, Bengali, Tamil): save a job, an amount, received or pending, and the
// questions "how much today" and "how much is pending". The big sheets are in corpus/ and numbersIndic.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type RulesCtx, readByRules } from "../insights/askRules.ts";
import { TEAM_CTX } from "./fixtures.ts";
import { parse } from "./parser.ts";

const SAVE: [string, number, string][] = [
  ["ಶರ್ಮಾ ಜಿ ಸ್ವಿಫ್ಟ್ ಬ್ರೇಕ್ ಬದಲಾಯಿಸಿದೆ ಐನೂರು ರೂಪಾಯಿ ಬಂತು", 500, "received"],
  ["ಶರ್ಮಾ ಜಿ ಸ್ವಿಫ್ಟ್ ಎರಡು ಸಾವಿರ ರೂಪಾಯಿ ಬಾಕಿ", 2000, "pending"],
  ["শর্মা জি সুইফট ব্রেক বদলেছি পাঁচশো টাকা পেয়েছি", 500, "received"],
  ["শর্মা জি সুইফট দুই হাজার টাকা বাকি", 2000, "pending"],
  ["ஷர்மா ஜி ஸ்விஃப்ட் பிரேக் மாற்றினேன் ஐநூறு ரூபாய் வந்தது", 500, "received"],
  ["ஷர்மா ஜி ஸ்விஃப்ட் இரண்டாயிரம் ரூபாய் பாக்கி", 2000, "pending"],
];

test("Kannada, Bengali, Tamil: a job sentence finds the job, the amount and the payment", () => {
  for (const [text, amount, payment] of SAVE) {
    const u = parse(text, TEAM_CTX);
    assert.equal(u.intent, "update_job", text);
    assert.notEqual(u.target.ref, null, text);
    assert.deepEqual([u.fields.amount, u.fields.payment], [amount, payment], text);
  }
});

test("Kannada, Bengali, Tamil: pending money and today's money are asked and read", () => {
  const ctx: RulesCtx = { trade: "mechanic", shopKind: "team", customers: [] };
  for (const text of ["ಬಾಕಿ ಹಣ ಎಷ್ಟು", "বাকি টাকা কত", "பாக்கி பணம் எவ்வளவு"])
    assert.equal(parse(text, TEAM_CTX).intent, "ask_count", text);
  for (const text of ["ಇವತ್ತು ಎಷ್ಟು ಬಂತು", "আজ কত এসেছে", "இன்று எவ்வளவு வந்தது"]) {
    const q = readByRules(text, ctx).query;
    assert.equal(q?.period?.kind === "named" ? q.period.name : null, "today", text);
  }
});
