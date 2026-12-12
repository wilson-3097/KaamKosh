import assert from "node:assert/strict";
import { test } from "node:test";
import { devaEnglish } from "./devaEnglish.ts";
import { TEAM_CTX } from "./fixtures.ts";
import { moneyWords } from "./moneyWords.ts";
import { parse } from "./parser.ts";
import { rulesDecide, rulesOwn, withRulesFill } from "./reconcile.ts";
import { emptyUnderstood, type Understood } from "./types.ts";

const decided = (text: string) => rulesDecide(parse(text, TEAM_CTX), text);

test("the rules read a command or a Hisaab question, and the model is not asked", () => {
  for (const text of [
    "Sab theek hai",
    "Kitne job open hain?",
    "Kitne job parts ke wait mein hain?",
    "Aaj kya hua?",
    "Is mahine kitna kamaya?",
    "Paisa baaki kitna hai?",
    "Pichhle mahine kitna kharcha hua?",
    "Nahi, barah sau",
    "galat hai, 900",
  ])
    assert.equal(decided(text), true, text);
});

test("a sentence about work goes to the model", () => {
  for (const text of [
    "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.",
    "Verma ji ki Activa, self start nahi ho raha, naya job",
    "शर्मा जी की स्विफ्ट में अगले ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
    "Sharma ji ka pichhla kaam kya tha?",
    "Bose ji ke paise mil gaye",
    "brake pad nahi badla",
  ])
    assert.equal(decided(text), false, text);
});

function reading(intent: Understood["intent"], fields: Partial<Understood["fields"]> = {}) {
  const u = emptyUnderstood(intent);
  Object.assign(u.fields, fields);
  return u;
}

test("a model that took no words from a sentence the rules took words from gets the rules' words", () => {
  // what the real Groq model returned for "Verma ji ki Activa, self start nahi ho raha, naya job"
  const model = reading("new_job");
  model.target = { ...model.target, named: true, customer_said: "Verma ji" };
  const rules = reading("new_job", { complaint: "self start nahi ho raha" });
  const out = withRulesFill(model, rules);
  assert.equal(out?.fields.complaint, "self start nahi ho raha");
  assert.equal(out?.target.customer_said, "Verma ji", "the rest stays the model's");

  // and for an estimate: the model took the amount, the rules took the finding and the need
  const est = withRulesFill(
    reading("update_job", { amount: 1500, amount_kind: "estimate", status: "in_progress" }),
    reading("update_job", {
      diagnosis: "अगले ब्रेक पैड घिस गए हैं",
      needs: "नए लगाने पड़ेंगे",
      amount: 1500,
      amount_kind: "estimate",
    }),
  );
  assert.deepEqual(
    [est?.fields.diagnosis, est?.fields.needs, est?.fields.amount, est?.fields.status],
    ["अगले ब्रेक पैड घिस गए हैं", "नए लगाने पड़ेंगे", 1500, "in_progress"],
  );
});

test("the work the rules slot by default is not filled in: a status phrase is not work (the real Gemini left it out)", () => {
  // "Dzire ka kaam complete nahi hua, parts ka wait hai": the model took the status only
  const model = reading("update_job", { status: "waiting_parts" });
  const rules = reading("update_job", {
    work_done: "kaam complete nahi hua",
    status: "waiting_parts",
  });
  assert.equal(withRulesFill(model, rules), model);
});

test("a model that took any words keeps its reading; so does one the rules cannot add to", () => {
  const model = reading("update_job", { work_done: "tubelight lagayi", amount: 400 });
  const rules = reading("update_job", { diagnosis: "kuch aur", work_done: "tubelight lagayi" });
  assert.equal(withRulesFill(model, rules), model);
  const bare = reading("update_job", { payment: "received" });
  assert.equal(withRulesFill(bare, reading("update_job")), bare, "the rules found no words");
  const history = reading("ask_history");
  assert.equal(withRulesFill(history, reading("update_job", { work_done: "x" })), history);
  assert.equal(withRulesFill(bare, reading("unknown")), bare);
});

test("a job is opened by its words only: the rules decide new_job or update_job (a real model took the Swift's brake pads for a new job)", () => {
  const text = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";
  const wrong = reading("new_job", { work_done: "naye brake pad laga diye", amount: 1500 });
  wrong.fields.amount_kind = "charged";
  const out = withRulesFill(wrong, parse(text, TEAM_CTX));
  assert.equal(out?.intent, "update_job");
  assert.deepEqual(
    [out?.fields.work_done, out?.fields.amount, out?.fields.status],
    ["naye brake pad laga diye", 1500, "completed"],
    "the model's words stay, and the rules add the status they read in 'gaadi de di'",
  );

  const opened = "Mehta ji ki Splendor, chain se awaaz aa rahi hai, job banao";
  const model = reading("update_job", { complaint: "chain se awaaz aa rahi hai" });
  assert.equal(withRulesFill(model, parse(opened, TEAM_CTX))?.intent, "new_job");
});

test("a fact the model left empty and the rules read is the rules'; money the rules read is theirs too", () => {
  const model = reading("update_job", { work_done: "MCB badli" });
  const rules = reading("update_job", {
    amount: 350,
    amount_kind: "charged",
    payment: "received",
    status: "completed",
    due: "2026-11-29",
    assignee_said: "Raju",
    parts_cost: 180,
  });
  const out = withRulesFill(model, rules);
  assert.deepEqual(out?.fields, { ...model.fields, ...rules.fields, work_done: "MCB badli" });

  const given = reading("update_job", {
    work_done: "MCB badli",
    amount: 400,
    amount_kind: "total",
    payment: "pending",
    status: "in_progress",
  });
  const kept = withRulesFill(given, rules);
  assert.deepEqual(
    [kept?.fields.amount, kept?.fields.amount_kind, kept?.fields.payment, kept?.fields.status],
    [350, "charged", "received", "in_progress"],
    "the money is the rules' when they read it (scripts/accuracy/saved.ts); the status the model gave stays",
  );
  assert.deepEqual(
    [kept?.fields.due, kept?.fields.assignee_said, kept?.fields.parts_cost],
    ["2026-11-29", "Raju", 180],
    "while what it left out is filled",
  );
});

test("a reading the rules add nothing to is returned as it came", () => {
  const model = reading("update_job", { work_done: "x", amount: 100, amount_kind: "charged" });
  assert.equal(withRulesFill(model, reading("update_job", { amount: 100 })), model);
  const out = withRulesFill(model, reading("new_job"));
  assert.notEqual(out, model, "the intent is the rules'");
  assert.equal(out?.intent, "new_job");
});

test("a model that gave up on a sentence the rules read leaves it to the rules", () => {
  assert.equal(withRulesFill(reading("unknown"), reading("update_job", { work_done: "x" })), null);
  const unknown = reading("unknown");
  assert.equal(withRulesFill(unknown, reading("unknown")), unknown);
});

// R1 #1 and #2 (28 Nov review): a model that reads a work sentence as a command acted on the record: "confirm_jobs"
// approved every job waiting for the OK, "correct" overwrote the update before it, "undo" removed it.
test("a command the model reads is believed only when the sentence's own words say it", () => {
  const swift = "Sharma ji ki Swift, disc bhi badli";
  const rulesWork = parse(swift, TEAM_CTX);
  assert.equal(rulesWork.intent, "update_job");
  for (const intent of ["confirm_jobs", "correct", "undo"] as const)
    assert.equal(
      withRulesFill(reading(intent), rulesWork, swift),
      null,
      `${intent} for a work sentence: the rules' reading stands`,
    );
  const noUndoWord = "isko naye brake pad laga ke de diya";
  assert.equal(withRulesFill(reading("undo"), parse(noUndoWord, TEAM_CTX), noUndoWord), null);
  // an undo that says it, in a sentence longer than the rules' whole-sentence match, is the model's
  const longer = "pichla wala hata do bhai";
  const undo = reading("undo");
  assert.equal(withRulesFill(undo, parse(longer, TEAM_CTX), longer), undo);
  // the rules' own command wins over a model's work reading ("nahi, barah sau" read as one more charge)
  const fix = "nahi, barah sau";
  assert.equal(
    withRulesFill(reading("update_job", { amount: 1200 }), parse(fix, TEAM_CTX), fix),
    null,
  );
});

test("a model's count for a sentence the rules do not read as a count is refused", () => {
  const text = "kal ka plan kya hai";
  const rules = parse(text, TEAM_CTX);
  assert.equal(rules.intent, "unknown");
  assert.equal(withRulesFill(emptyUnderstood("ask_today"), rules, text), null);
  assert.equal(withRulesFill(emptyUnderstood("ask_count"), rules, text), null);
});

test("the customer is the rules' where the model named none, or the same name it could not place", () => {
  const rules = reading("update_job", { amount: 8500 });
  rules.target = { ...rules.target, named: true, ref: "c43", customer_said: "Tiwari sahab" };
  // what the real model returned for "Tiwari sahab ka kaam kiya, chain badla aur aur 8000, matlab 8500 charge kiya"
  const unsure = reading("update_job", { amount: 8500 });
  unsure.target = {
    ...unsure.target,
    named: true,
    alternatives: ["c43", "c47"],
    customer_said: "Tiwari sahab",
  };
  assert.equal(withRulesFill(unsure, rules)?.target.ref, "c43");
  assert.equal(
    withRulesFill(reading("update_job", { amount: 8500 }), rules)?.target.customer_said,
    "Tiwari sahab",
  );
  // another name, or a model that placed it: the model's
  const other = reading("update_job", { amount: 8500 });
  other.target = {
    ...other.target,
    named: true,
    alternatives: ["c1", "c2"],
    customer_said: "Sharma ji",
  };
  assert.equal(withRulesFill(other, rules)?.target.customer_said, "Sharma ji");
});

test("four or more amounts: the rules decide only when every number has a place and the money adds up", () => {
  const text = "brake 200 lage, pad 300 lage, tyre 400 lage, 3000 liye, 2500 mile";
  const read = (costs: number[], paid = 2500) => {
    const u = reading("update_job", { amount: 3000, parts_cost: costs.reduce((a, b) => a + b, 0) });
    u.paid_now = paid;
    u.cost_items = costs.map((amount) => ({ description: "x", amount }));
    return u;
  };
  assert.equal(rulesDecide(read([200, 300, 400]), text), true);
  // 400 is said and has no place in the reading
  assert.equal(rulesDecide(read([200, 300]), text), false);
  // money received above the bill does not add up
  assert.equal(rulesDecide(read([200, 300, 400], 3500), text), false);
});

test("rules that read only a part payment keep the payment, and the model's money is dropped", () => {
  const model = reading("update_job", {
    work_done: "MCB badli",
    amount: 2500,
    amount_kind: "charged",
    payment: "received",
    parts_cost: 300,
  });
  model.paid_now = 700;
  model.items = [{ description: "MCB", amount: 2500 }];
  const rules = reading("update_job", { payment: "received" });
  rules.paid_now = 1500;
  const out = withRulesFill(model, rules);
  assert.equal(out?.paid_now, 1500, "the rules' payment");
  assert.equal(out?.fields.amount, null, "the model's amount is gone");
  assert.equal(out?.fields.parts_cost, null);
  assert.equal(out?.items, undefined, "so are its items");
  assert.equal(out?.fields.work_done, "MCB badli", "the words stay the model's");
});

test("rulesOwn: a plain named work sentence with one amount is the rules' alone; anything less plain goes to the model", () => {
  const own = (text: string) => {
    const plain = moneyWords(devaEnglish(text));
    return rulesOwn(parse(plain, TEAM_CTX), plain);
  };
  for (const t of [
    "Patel ji ka pankha theek kiya, 800 rupaye mile",
    "Iyer ji ka starter badla, dedh sau rupaye mile",
    "Varma ji ka pankha theek kiya, 500 ka bill, baaki hai",
  ])
    assert.equal(own(t), true, t);
  for (const t of [
    "Sharma ji ka pankha theek kiya, 800 rupaye mile", // two Sharmas: which one is asked
    "Kapadia ji ka pankha theek kiya, 800 rupaye mile", // a name of no entry: new, or misheard
    "Iyyer ji ka starter badla, 150 rupaye mile",
    "unke yahan se 500 mil gaye", // nobody named
    "Hegde ji ke yahan pankha theek kiya", // no amount
    "Malik ji ka pankha badla, 1500 liye, 400 ka naya pankha laga", // two amounts
    "Mehra ji ke yahan 600 ka switch badla, mile", // the amount inside the work clause
    "Fixed the tube light at Bhatt ji's shop, charged 600, got paid in cash", // English order
    "सिंह जी का पंखा ठीक किया, आठ सौ रुपये मिले", // Devanagari: the model gives the hi and en lines
    "Singh ji ki gaadi ka kaam khatam, 2200 mile",
  ])
    assert.equal(own(t), false, t);
});
