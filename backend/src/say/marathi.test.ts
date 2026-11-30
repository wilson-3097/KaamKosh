// Marathi (draft by Claude, needs native review): number words, case endings glued to names, and whole sentences
// read as their Hindi equivalents are.
import assert from "node:assert/strict";
import { test } from "node:test";
import { REF, SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { marathiToHindiEndings } from "./marathi.ts";
import { findNumbers, tokenize } from "./numbers.ts";
import { parse } from "./parser.ts";

const read = (t: string) => findNumbers(tokenize(t).tokens).map((n) => n.value);

const AMOUNTS: [string, number][] = [
  ["पंचवीस", 25],
  ["एकवीस रुपये", 21],
  ["बावीस", 22],
  ["तेवीस", 23],
  ["चोवीस", 24],
  ["सत्तावीस", 27],
  ["अठ्ठावीस", 28],
  ["एकोणतीस", 29],
  ["एकोणीस", 19],
  ["पन्नास रुपये", 50],
  ["एकावन्न", 51],
  ["पंचाहत्तर", 75],
  ["ऐंशी", 80],
  ["नव्वद", 90],
  ["नव्व्याण्णव", 99],
  ["शंभर रुपये", 100],
  ["एकशे पन्नास", 150],
  ["दीडशे", 150],
  ["अडीचशे", 250],
  ["दोनशे", 200],
  ["साडेतीनशे", 350],
  ["पाचशे पन्नास रुपये", 550],
  ["नऊशे", 900],
  ["हजार रुपये", 1000],
  ["दीड हजार", 1500],
  ["अडीच हजार", 2500],
  ["साडेतीन हजार", 3500],
  ["साडे तीन हजार", 3500],
  ["सव्वा हजार", 1250],
  ["पावणे दोन हजार", 1750],
  ["दोन हजार पाचशे", 2500],
  ["पाच हजारांचे", 5000],
  ["पाचशेचे", 500],
  ["दोन लाख", 200000],
  ["अडीच लाख रुपये", 250000],
  ["५००", 500],
  ["₹५००", 500],
  ["१,५००", 1500],
];
test("amounts said in Marathi words and digits are read as one amount", () => {
  for (const [text, value] of AMOUNTS) assert.deepEqual(read(text), [value], text);
});

test("तेरा (13) is an amount only beside a unit or a rupee word", () => {
  assert.deepEqual(read("तेरा रुपये"), [13]);
  assert.deepEqual(read("तेरा हजार"), [13000]);
  assert.deepEqual(read("तेरा वाजता"), []);
});

test("a name with a Marathi ending becomes the Hindi words the parser reads", () => {
  assert.equal(
    marathiToHindiEndings("वर्मा यांच्याकडे पंखा बदलला", TEAM_CTX),
    "वर्मा जी के यहाँ पंखा बदलला",
  );
  assert.equal(marathiToHindiEndings("शर्मांकडे पंखा बदलला", TEAM_CTX), "शर्मा के यहाँ पंखा बदलला");
  assert.equal(marathiToHindiEndings("देशमुखांकडे पंखा बदलला", TEAM_CTX), "देशमुख के यहाँ पंखा बदलला");
  assert.equal(
    marathiToHindiEndings("खान साहेबांची गाडी तयार आहे", TEAM_CTX),
    "खान साहब की गाडी तयार आहे",
  );
  // a common noun with the same ending is not cut
  assert.equal(marathiToHindiEndings("पंख्याचा रेग्युलेटर बदलला आहे", TEAM_CTX), "पंख्याचा रेग्युलेटर बदलला आहे");
});

test("Hindi, English and Latin text pass through untouched", () => {
  for (const t of [
    "वर्मा जी के यहाँ पंखा बदला, 500 लिए",
    "उजाला सांचा आया, पंद्रह सौ रुपये",
    "Verma ji ke yahan fan badla, 500 liye",
  ])
    assert.equal(marathiToHindiEndings(t, TEAM_CTX), t);
});

test("Marathi is read as its Hindi equivalent", () => {
  const hi = parse("वर्मा जी के यहाँ पंखा बदला, 500 लिए", TEAM_CTX);
  const mr = parse("वर्मा यांच्याकडे पंखा बदलला, ५०० घेतले", TEAM_CTX);
  assert.equal(mr.intent, hi.intent);
  assert.equal(mr.target.ref, REF.activa);
  assert.equal(mr.target.customer_said, hi.target.customer_said);
  assert.equal(mr.fields.amount, 500);
  assert.equal(mr.fields.amount, hi.fields.amount);
  assert.equal(mr.fields.payment, "received");
  assert.equal(mr.fields.payment, hi.fields.payment);
  assert.ok(mr.fields.work_done?.includes("पंखा"));
});

test("a name glued to its ending: शर्मांकडे is Sharma ji, who has two vehicles", () => {
  const u = parse("शर्मांकडे ब्रेक पॅड बदलले, दीड हजार", TEAM_CTX);
  assert.equal(u.intent, "update_job");
  assert.equal(u.target.customer_said, "Sharma ji");
  assert.deepEqual(u.target.alternatives, [REF.swift, REF.wagonr]);
  assert.equal(u.fields.amount, 1500);
  const solo = parse("शर्मांकडे ब्रेक पॅड बदलले, दीड हजार", SOLO_CTX);
  assert.equal(solo.target.ref, REF.sharmaSolo);
});

test("साहेबांची गाडी तयार आहे: the vehicle is done and the amount is read", () => {
  const u = parse("खान साहेबांची गाडी तयार आहे, बाकी २००० आहेत", TEAM_CTX);
  assert.equal(u.target.ref, REF.splendor);
  assert.equal(u.fields.status, "completed");
  assert.equal(u.fields.amount, 2000);
  const pending = parse("खान साहेबांची गाडी तयार आहे, २००० बाकी आहेत", TEAM_CTX);
  assert.equal(pending.fields.payment, "pending");
  assert.equal(pending.fields.amount, 2000);
});

test("a customer the shop has not seen: देशमुख साहेबांकडे", () => {
  const u = parse("देशमुख साहेबांकडे पंखा बदलला, ५०० घेतले", TEAM_CTX);
  assert.equal(u.target.ref, null);
  assert.match(u.target.customer_said ?? "", /^Deshmukh/);
  assert.equal(u.fields.amount, 500);
  assert.equal(u.fields.payment, "received");
});

test("pending, done and waiting for parts in Marathi", () => {
  const pending = parse("गुप्ता यांचा पंखा दुरुस्त केला, ३०० बाकी आहेत", TEAM_CTX);
  assert.equal(pending.fields.payment, "pending");
  assert.equal(pending.fields.amount, 300);
  const parts = parse("खान साहेबांची गाडी, पार्टची वाट", TEAM_CTX);
  assert.equal(parts.target.ref, REF.splendor);
  assert.equal(parts.fields.status, "waiting_parts");
});
