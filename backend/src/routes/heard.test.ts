import assert from "node:assert/strict";
import { test } from "node:test";
import { heardOf } from "../say/receipt.ts";

test("heard marks the amount and the phone, not one as the other", () => {
  const h = heardOf("Gupta ji ka kaam pandrah sau, number 9876543210", null);
  assert.ok(h);
  const money = h.spans.filter((s) => s.kind === "money");
  assert.equal(money[0]?.value, 1500);
  assert.equal(h.text.slice(money[0]?.start, money[0]?.end), "pandrah sau");
  const phone = h.spans.find((s) => s.kind === "phone");
  assert.equal(h.text.slice(phone?.start, phone?.end), "9876543210");
  assert.equal(h.spans.filter((s) => s.kind === "money").length, 1);
});
test("no transcript, no heard", () => assert.equal(heardOf(null, null), null));

import { replyLangOf } from "../say/receipt.ts";

test("reply language follows the script spoken", () => {
  assert.equal(replyLangOf("शर्मा जी का काम 500"), "hi");
  // Hindi in Latin letters is still Hindi; plain English is English; what the speech engine heard decides a Latin sentence
  assert.equal(replyLangOf("Sharma ji ka kaam 500"), "hi");
  assert.equal(replyLangOf("fixed the fan for Sharma, 500 rupees"), "en");
  assert.equal(replyLangOf("fixed the fan for Sharma", "ta"), "ta");
  assert.equal(replyLangOf("fixed the fan for Sharma", "en"), "en");
  assert.equal(replyLangOf("शर्मा fan 500", "en"), "hi");
  assert.equal(replyLangOf("  "), null);
  assert.equal(replyLangOf("ಶರ್ಮಾ ಅವರ ಕೆಲಸ 500"), "kn");
  assert.equal(replyLangOf("শর্মা জির কাজ 500"), "bn");
  assert.equal(replyLangOf("சர்மா வேலை 500"), "ta");
});

test("heard: a plate, a count and a time are not money; a Devanagari name is marked", () => {
  const h = heardOf("DL 3C AB 1234 ka kaam 3 din, 500 liye", null);
  assert.deepEqual(
    h?.spans.filter((s) => s.kind === "money").map((s) => s.value),
    [500],
  );
  const card = {
    kind: "saved",
    job: { customer: "Neha ji", customer_hi: "नेहा जी" },
  } as unknown as Parameters<typeof heardOf>[1];
  const n = heardOf("नेहा जी का काम 500", card)?.spans.find((s) => s.kind === "name");
  assert.equal("नेहा जी का काम 500".slice(n?.start, n?.end), "नेहा");
  assert.equal(replyLangOf("1500"), null);
});
