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
  assert.equal(replyLangOf("Sharma ji ka kaam 500"), "en");
  assert.equal(replyLangOf("  "), null);
});
