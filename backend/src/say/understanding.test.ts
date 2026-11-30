// One sentence per bug class the generated accuracy run (scripts/accuracy) found and the reader now reads as a careful
// listener would. Read the way decide() reads a typed sentence: the normalisers, then the rules.
import assert from "node:assert/strict";
import { test } from "node:test";
import { devaEnglish } from "./devaEnglish.ts";
import { SOLO_CTX } from "./fixtures.ts";
import { moneyWords } from "./moneyWords.ts";
import { parse } from "./parser.ts";

const read = (s: string) => parse(moneyWords(devaEnglish(s)), SOLO_CTX);
const money = (s: string) => {
  const u = read(s);
  return [u.fields.amount, u.fields.payment, u.paid_now ?? null, u.fields.parts_cost];
};

test("a new customer named after an opener, with an honorific anywhere, or as the speaker says it", () => {
  assert.equal(
    read("aaj Khan sahab ke ghar gaya, fan theek kiya, 500 liye").target.customer_said,
    "Khan sahab",
  );
  assert.equal(
    read("At Chauhan sahab's place today, fixed the fan, charged 500").target.customer_said,
    "Chauhan sahab",
  );
  assert.equal(
    read("Ramesh called, his fan was not working, fixed it, charged 500").target.customer_said,
    "Ramesh",
  );
  assert.equal(
    read("Visited Verma. fixed the fan, took 500 from him").target.customer_said,
    "Verma",
  );
  assert.equal(read("रमेश के यहाँ गया, पंखा ठीक किया, 500 लिए").target.customer_said, "Ramesh");
  assert.equal(read("um Deepak bhai ka kaam kiya, 500 liye").target.customer_said, "Deepak bhai");
  assert.equal(
    read("Visited Mehtaji. fixed the fan, 500 liye").target.ref,
    "c3",
    "Mehtaji is Mehta ji",
  );
});

test("words that only look like a name are not one", () => {
  for (const s of [
    "pankha theek kar diya ji, 500 liye",
    "kaam ho gaya bhai",
    "bijli ka kaam kiya, 800 liye",
    "Balaji Electronics se part liya, 500 laga",
    "office ka AC theek karne gaya, 500 liye",
  ])
    assert.equal(read(s).target.customer_said, null, s);
});

test("money still to come, and money taken with no number, say the payment", () => {
  assert.equal(
    read("fridge theek kiya, 1500 ka bill, paise baad mein denge").fields.payment,
    "pending",
  );
  assert.equal(read("fixed the fridge, charged 1500, he will pay later").fields.payment, "pending");
  assert.equal(read("fixed the fridge for 2150, got the money").fields.payment, "received");
});

test("an advance said after its number is money received, never the bill", () => {
  const u = read(
    "Mehta ji ka fridge, compressor kharab hai, part aana baaki hai, 600 advance mile",
  );
  assert.deepEqual([u.fields.amount, u.paid_now, u.fields.status], [null, 600, "waiting_parts"]);
  assert.deepEqual(money("Mehta ji ka fridge theek kiya, 1500 ka kaam, 500 advance mile"), [
    1500,
    null,
    500,
    null,
  ]);
});

test("a change of mind inside an update is the update; said alone it is a correction", () => {
  const u = read("switch theek kar diya, 3400 nahi, 2800 charge kiya");
  assert.deepEqual([u.intent, u.fields.amount], ["update_job", 2800]);
  assert.equal(read("Visited Mishra, fixed the TV, bill is 7600, no, 6200").fields.amount, 6200);
  assert.equal(read("1200 nahi, 1500 kar do").intent, "correct");
  assert.deepEqual(money("replaced the TV, then received 5500, no, 6100"), [
    6100,
    "received",
    null,
    null,
  ]);
});

test("a payment phrase belongs to the number after it; 'Rs.' ends no sentence; money taken that the prices make", () => {
  assert.deepEqual(money("changed the brake charged 1000 he paid 700 300 is pending"), [
    1000,
    null,
    700,
    null,
  ]);
  assert.deepEqual(money("fan theek kiya 2700 ka bill 2150 mile 550 baaki hai"), [
    2700,
    null,
    2150,
    null,
  ]);
  assert.deepEqual(
    money(
      "replaced the brake for 650. repaired his geyser for Rs. 300, took 950 from him, parts cost me 500.",
    ),
    [950, "received", null, 500],
  );
});

test("numbers: 'so' is a word, and an 'aur' never joins a bigger amount", () => {
  assert.equal(read("so the tyre was faulty, still working on it").fields.amount, null);
  assert.equal(read("fixed the fan, costed me ₹1150 so charged 2000").fields.parts_cost, 1150);
  assert.equal(read("टायर के 2250, मोटर के तीन हज़ार एक सौ और 5350 का बिल बना").fields.amount, 5350);
});

test("the bill, the part paid and what is still due, in each language", () => {
  for (const s of [
    "fan theek kiya, 2700 ka bill, 1350 mile, 1350 baaki hai",
    "fixed the fan, charged 2700, he paid 1350, 1350 is pending",
    "पंखा ठीक किया, 2700 का बिल, 1350 मिले, 1350 बाकी है",
  ])
    assert.deepEqual(money(s), [2700, null, 1350, null], s);
  assert.deepEqual(money("fixed the fan, the part cost me 400, charged 1600, he gave only 700"), [
    1600,
    null,
    700,
    400,
  ]);
});

test("prices per task make the bill; a cost said once beside them is the job's", () => {
  const u = read("fridge ke 800, TV ke 3200, 4000 lunga");
  assert.deepEqual(
    u.items?.map((x) => x.amount),
    [800, 3200],
  );
  assert.equal(u.fields.amount, 4000);
  const v = read("fixed geyser for 1400, fixed brake for 3600, charged 5000, parts cost me 1950");
  assert.deepEqual([v.fields.amount, v.fields.parts_cost, v.items?.length], [5000, 1950, 2]);
});

test("costs said the ways people say them: mixed scripts, 'lage' beside a bill, 'kharcha ... hua'", () => {
  assert.deepEqual(money("battery बदला, पार्ट्स में 5400 लगे और 11900 का बिल"), [
    11900,
    null,
    null,
    5400,
  ]);
  assert.deepEqual(money("bike theek kiya 1150 lage 1300 ka bill"), [1300, null, null, 1150]);
  assert.deepEqual(money("pipe change kiya, kharcha 600 hua, 1000 liye"), [
    1000,
    "received",
    null,
    600,
  ]);
  const u = read(
    "brake theek kiya, 1000 ka part laga. TV change kiya, 1850 ka part laga, 4000 liye",
  );
  assert.deepEqual(
    u.cost_items?.map((x) => x.amount),
    [1000, 1850],
  );
  assert.ok(
    u.cost_items?.[0]?.description.includes("brake") &&
      u.cost_items?.[1]?.description.includes("TV"),
  );
});

test("speech slips: 'cost redmi', 'pay ment', words said twice, a status in plain words", () => {
  assert.equal(read("fixed the fan, it cost redmi 400, took 1000 from him").fields.parts_cost, 400);
  assert.equal(read("fixed the fan, charged 700, pay ment pending").fields.payment, "pending");
  assert.equal(
    read("found the chain was gone. waiting for for the part.").fields.status,
    "waiting_parts",
  );
  assert.equal(read("compressor was faulty, work is still going on").fields.status, "in_progress");
  assert.equal(
    read("MCB baar baar trip ho raha tha, naya MCB lagaya").fields.diagnosis,
    "MCB baar baar trip ho raha tha",
  );
});

test("the work text keeps the work and loses the money", () => {
  assert.equal(
    read("fixed the capacitor, charged 500 for that, replaced the bike for 700, he will pay later")
      .fields.work_done,
    "fixed the capacitor, replaced the bike",
  );
});
