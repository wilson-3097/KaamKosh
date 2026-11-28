import assert from "node:assert/strict";
import { test } from "node:test";
import { answerOf, type OpenQuestion } from "./answer.ts";

const which: OpenQuestion = {
  at: "2026-11-28T06:30:00.000Z",
  text: "Sharma ji ki gaadi, kaam chalu",
  text_hi: "Sharma ji ki gaadi, kaam chalu",
  screen: "jobs",
  job_id: null,
  yes_no: false,
  choices: [
    { job_id: 41, number: 141, names: ["Sharma ji", "शर्मा जी", "Swift", "स्विफ्ट"], plate: "1234" },
    { job_id: 40, number: 140, names: ["Sharma ji", "शर्मा जी", "WagonR", "वैगनआर"], plate: "5678" },
  ],
};
const yesNo: OpenQuestion = {
  ...which,
  yes_no: true,
  choices: [{ create: true, names: [], plate: null }],
};

test("which: one choice by a vehicle word, plate, number or position, in either script", () => {
  for (const [text, id] of [
    ["Swift", 41],
    ["स्विफ्ट वाली", 41],
    ["Sharma ji ki WagonR", 40],
    ["5678", 40],
    ["job 141", 41],
    ["doosra", 40],
    ["पहला", 41],
  ] as const)
    assert.deepEqual(answerOf(which, text), { job_id: id }, text);
});

test("which: two fit, nothing fits, or a longer sentence is not an answer", () => {
  for (const text of ["Sharma ji", "teesra", "haan", "Swift ka brake pad badla", ""])
    assert.equal(answerOf(which, text), null, text);
});

// H4 (28 Nov review): "nahi" said to "Which job?" went on as a fresh sentence and undid the save before it.
test("which: nahi, as the whole sentence, declines the question", () => {
  for (const text of ["nahi", "नहीं", "nahin", "no", "galat hai"])
    assert.equal(answerOf(which, text), "no", text);
  assert.equal(answerOf(which, "nahi, Swift wali"), null, "a longer sentence still goes on");
});

test("yes or no, as the whole sentence", () => {
  assert.deepEqual(answerOf(yesNo, "haan ji"), { create: true });
  assert.deepEqual(answerOf(yesNo, "हाँ"), { create: true });
  assert.equal(answerOf(yesNo, "nahi"), "no");
  assert.equal(answerOf(yesNo, "नहीं"), "no");
  assert.equal(answerOf(yesNo, "haan, brake bhi dekho"), null);
});
