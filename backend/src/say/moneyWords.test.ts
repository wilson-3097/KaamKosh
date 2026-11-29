import assert from "node:assert/strict";
import { test } from "node:test";
import { SOLO_CTX } from "./fixtures.ts";
import { moneyWords } from "./moneyWords.ts";
import { parse } from "./parser.ts";

const read = (s: string) => parse(moneyWords(s), SOLO_CTX);

test("'for N' beside several tasks that do not add up to what was taken are costs, and the loss follows", () => {
  const u = read(
    "I went to Sharma ji's house, fixed his fan for 400, fixed his TV for 5000, and took 1200 from him.",
  );
  assert.equal(u.fields.amount, 1200);
  assert.equal(u.fields.parts_cost, 5400);
  assert.equal(u.fields.payment, "received");
  assert.equal(u.cost_items?.length, 2);
  assert.equal(u.target.customer_said, "Sharma ji");
});

test("the same with the right 500: cost 900, charged 1200, profit 300", () => {
  const u = read("fixed his fan for 400, fixed his TV for 500, and took 1200 from him");
  assert.equal(u.fields.amount, 1200);
  assert.equal(u.fields.parts_cost, 900);
});

test("prices that add up to what was taken stay the bill's items", () => {
  const u = read("fixed fan for 400, fixed TV for 500 and took 900 from him");
  assert.equal(u.fields.parts_cost, null);
  assert.equal(u.fields.amount, 900);
});

test("Hindi: 'jisake 400 hue' is a cost and 'unse 1200 liye' the total, paid", () => {
  const u = read(
    "शर्मा जी के घर गया था उनका fan ठीक किया जिसके 400 हुए उनका TV ठीक किया जिसके 500 हुए और मैं उनसे 1200 लिए",
  );
  assert.equal(u.fields.amount, 1200);
  assert.equal(u.fields.parts_cost, 900);
});

test("no stray words are left in the work text", () => {
  const u = read(
    "I went to Sharma ji's house, fixed his fan for 400, fixed his TV for 5000, and took 1200 from him.",
  );
  assert.equal(u.fields.work_done, "fixed his fan, fixed his TV");
});

test("'N ka part laga' beside a payment keeps the cost", () => {
  const u = parse("fan theek kiya, 500 ka part laga, 1200 mile", SOLO_CTX);
  assert.equal(u.fields.parts_cost, 500);
  assert.equal(u.fields.amount, 1200);
  assert.equal(u.fields.payment, "received");
});

test("'took N from Gupta ji' with the cost in words: charged, paid, and the cost kept (30 Nov)", () => {
  const u = read(
    "Went to Gupta ji's house to fix his scooter. Then his chain was making noise, that was the issue. I fixed his chain, it costed me two hundred rupees and I took three hundred rupees from Gupta ji.",
  );
  assert.equal(u.fields.amount, 300);
  assert.equal(u.fields.payment, "received");
  assert.equal(u.fields.parts_cost, 200);
  const v = read("took 300 from Gupta ji, chain costed me 200");
  assert.deepEqual([v.fields.amount, v.fields.parts_cost], [300, 200]);
});

test("a lone 'do' stays a word: 'hata do' is not 2", () => {
  assert.equal(moneyWords("hata do"), "hata do");
  assert.equal(moneyWords("do sau ka part laga"), "200 ka part laga");
});
