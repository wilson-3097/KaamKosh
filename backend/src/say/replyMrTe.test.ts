// kn, bn, ta, mr, te: draft, needs native review. A small spot check of the Marathi and Telugu replies; the sweep of
// every reply is in localise.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { replyLangOf } from "./receipt.ts";
import * as r from "./reply.ts";

const f: r.SaveFacts = {
  customer: "Verma ji",
  vehicle: "Fan",
  jobNumber: 12,
  diagnosis: null,
  work: "pankha badla",
  needs: null,
  amount: 500,
  kind: "charged",
  payment: "received",
  status: "completed",
};

test("the save read-back, the undo line and a status line exist in mr and te, in script", () => {
  const save = r.r1(f);
  assert.match(save.mr ?? "", /^[\p{Script=Devanagari}\d\s₹,.:()A-Za-z]+$/u);
  assert.match(save.mr ?? "", /सेव्ह झाले\.$/u);
  assert.match(save.mr ?? "", /₹500/);
  assert.match(save.te ?? "", /\p{Script=Telugu}/u);
  assert.match(save.te ?? "", /సేవ్ అయింది\.$/u);
  assert.match(save.te ?? "", /₹500/);
  assert.notEqual(save.mr, save.hi);
  const undo = r.r15("Verma ji", null, "update");
  assert.match(undo.mr ?? "", /\p{Script=Devanagari}/u);
  assert.match(undo.te ?? "", /\p{Script=Telugu}/u);
  const status = r.r6("Raju", "x", "in_progress", 0);
  assert.match(status.mr ?? "", /काम चालू आहे/u);
  assert.match(status.te ?? "", /పని జరుగుతోంది/u);
  assert.doesNotMatch(status.mr ?? "", /\p{Script=Telugu}/u);
  assert.doesNotMatch(status.te ?? "", /\p{Script=Devanagari}/u);
});

test("replyLangOf tells Marathi from Hindi and finds Telugu", () => {
  assert.equal(replyLangOf("वर्मा यांच्याकडे पंखा बदलला, ५०० घेतले"), "mr");
  assert.equal(replyLangOf("वर्मा जी के यहाँ पंखा बदला, 500 लिए"), "hi");
  assert.equal(replyLangOf("వర్మ గారి ఫ్యాన్ మార్చాను, 500 తీసుకున్నాను"), "te");
  assert.equal(replyLangOf("वर्मा जी के यहाँ पंखा बदला, 500 लिए", "mr"), "mr");
});
