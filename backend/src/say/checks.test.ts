import assert from "node:assert/strict";
import { test } from "node:test";
import { check, checkModelOutput, englishOk, hindiOk } from "./checks.ts";
import { SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { emptyUnderstood, type Intent, type Understood } from "./types.ts";

function update(fields: Partial<Understood["fields"]>, intent: Intent = "update_job"): Understood {
  const u = emptyUnderstood(intent);
  u.target.named = true;
  u.target.ref = "v1";
  Object.assign(u.fields, fields);
  return u;
}

const RAJU_WORK = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";

test("an amount the transcript says once: unchanged, no notes", () => {
  const u = update({
    work_done: "naye brake pad laga diye",
    amount: 1500,
    amount_kind: "charged",
    status: "completed",
  });
  const r = check(u, RAJU_WORK, TEAM_CTX);
  assert.deepEqual(r, { u, notes: [] });
  assert.ok("u" in r && r.u !== u, "a new object");
});

test("an amount that is not in the transcript is replaced by the one amount the rules read", () => {
  const u = update({
    work_done: "naye brake pad laga diye",
    amount: 1800,
    amount_kind: "charged",
    status: "completed",
  });
  const r = check(u, RAJU_WORK, TEAM_CTX);
  assert.ok("u" in r);
  assert.deepEqual([r.u.fields.amount, r.u.fields.status, r.notes], [1500, "completed", []]);
});

test("an amount the transcript has no number for is dropped", () => {
  const r = check(
    update({ work_done: "tyre badla", amount: 300, amount_kind: "charged" }),
    "Sharma ji ki Swift, tyre badla",
    TEAM_CTX,
  );
  assert.deepEqual(r, { u: update({ work_done: "tyre badla" }), notes: ["amount_dropped"] });
});

test("a dropped amount with nothing else to save is rejected with reply 19", () => {
  assert.deepEqual(
    check(update({ amount: 1800, amount_kind: "charged" }), "Sharma ji ki Swift ka kaam", TEAM_CTX),
    { reject: 19 },
  );
});

test("two different amounts: the words beside each give its place, never the first one kept on a guess", () => {
  // "500 liye, 200 baaki": 500 taken now and 200 still due make a bill of 700, whichever number a reader took
  const text = "Sharma ji ki Swift, 500 liye, 200 baaki";
  for (const amount of [500, 200]) {
    const r = check(update({ work_done: null, amount, amount_kind: "charged" }), text, TEAM_CTX);
    assert.ok("u" in r);
    assert.deepEqual(
      [r.u.fields.amount, r.u.paid_now, r.u.fields.payment],
      [700, 500, null],
      String(amount),
    );
  }
  // "kul 2500, 1000 baaki": the bill, 1000 of it still due; a payment made up for it is not kept
  const total = check(
    update({ amount: 2500, amount_kind: "total", payment: "received" }),
    "kul 2500 rupaye, 1000 baaki",
    TEAM_CTX,
  );
  assert.ok("u" in total);
  assert.deepEqual([total.u.fields.amount, total.u.paid_now], [2500, 1500]);
  // two sums taken with nothing to tell them apart ("500 liye, 800 liye"): no amount is saved, the speaker is told
  const two = check(
    update({ work_done: "kaam kiya", amount: 500, amount_kind: "charged", payment: "received" }),
    "Sharma ji ki Swift, kaam kiya, 500 liye, 800 liye",
    TEAM_CTX,
  );
  assert.ok("u" in two);
  assert.deepEqual([two.u.fields.amount, two.notes], [null, ["amount_dropped"]]);
});

test("the same amount twice is one amount", () => {
  const u = update({ amount: 1500, amount_kind: "charged", payment: "received" });
  const r = check(u, "1500 rupaye liye, 1500 rupaye", TEAM_CTX);
  assert.deepEqual(r, { u, notes: [] });
});

test("a text field made of words that are not in the transcript becomes the transcript", () => {
  const text = "शर्मा जी की Swift, नए brake pad लगा दिए, पंद्रह सौ रुपये";
  const r = check(
    update({ work_done: "replaced the brake pads", amount: 1500, amount_kind: "charged" }),
    text,
    TEAM_CTX,
  );
  assert.deepEqual(r, {
    u: update({ work_done: text, amount: 1500, amount_kind: "charged" }),
    notes: [],
  });
});

test("the transcript stored is the whole of it, trimmed", () => {
  const r = check(update({ work_done: "fitted pads" }), "  Swift mein pad badle  ", TEAM_CTX);
  assert.deepEqual(r, { u: update({ work_done: "Swift mein pad badle" }), notes: [] });
});

test("a finding or need that was made up is dropped, and the transcript is kept as the work", () => {
  const text = "आगे के brake pad घिस गए हैं";
  const r = check(update({ diagnosis: "front pads are worn" }), text, TEAM_CTX);
  assert.deepEqual(r, { u: update({ work_done: text }), notes: [] });
  const kept = check(
    update({ diagnosis: "brake pad घिस गए", needs: "new pads", work_done: "आगे के brake pad" }),
    text,
    TEAM_CTX,
  );
  assert.deepEqual(kept, {
    u: update({ diagnosis: "brake pad घिस गए", work_done: "आगे के brake pad" }),
    notes: [],
  });
});

test("words of the transcript in another order, or in another spelling of the same letters, are fine", () => {
  const u = update({ work_done: "laga diye naye brake pad" });
  assert.deepEqual(check(u, "naye brake pad laga diye", TEAM_CTX), { u, notes: [] });
  const v = update({ work_done: "हूँ ज़रूर" });
  assert.deepEqual(check(v, "जरूर हूं", TEAM_CTX), { u: v, notes: [] });
  const w = update({ diagnosis: "MCB बार-बार trip" });
  assert.deepEqual(check(w, "MCB बार बार trip हो रहा था", TEAM_CTX), { u: w, notes: [] });
});

test("an update with nothing to save is rejected with reply 19", () => {
  assert.deepEqual(check(update({}), "Sharma ji ki Swift", TEAM_CTX), { reject: 19 });
  assert.deepEqual(check(update({ parts: ["brake pad"] }), "Sharma ji ki Swift", TEAM_CTX), {
    reject: 19,
  });
});

test("a status alone, or a payment alone, is something to save", () => {
  const s = update({ status: "completed" });
  assert.deepEqual(check(s, "gaadi de di", TEAM_CTX), { u: s, notes: [] });
  const p = update({ payment: "pending" });
  assert.deepEqual(check(p, "Sharma ji ki Swift, paise baaki hain", TEAM_CTX), { u: p, notes: [] });
  for (const f of [
    { needs: "battery chahiye" },
    { diagnosis: "brake kharab" },
    { work_done: "tyre badla" },
  ] as const) {
    const u = update(f);
    assert.ok("u" in check(u, `${Object.values(f)[0]}`, TEAM_CTX));
  }
});

test("other intents pass through, never rejected, whatever their fields", () => {
  const intents: Intent[] = [
    "ask_history",
    "undo",
    "unknown",
    "new_job",
    "correct",
    "ask_count",
    "ask_today",
    "confirm_jobs",
  ];
  for (const intent of intents) {
    const empty = emptyUnderstood(intent);
    assert.deepEqual(check(empty, "kuch bhi", TEAM_CTX), { u: empty, notes: [] }, intent);
    // an amount the text does not have is not dropped on a pass-through intent
    const odd = update({ amount: 1800, amount_kind: "charged" }, intent);
    assert.deepEqual(check(odd, "pandrah sau rupaye", TEAM_CTX), { u: odd, notes: [] }, intent);
  }
});

test("the input is never changed", () => {
  const cases: [Understood, string][] = [
    [
      update({ work_done: "fitted pads", amount: 1800, amount_kind: "charged", parts: ["pad"] }),
      RAJU_WORK,
    ],
    [update({ amount: 500, amount_kind: "charged", payment: "pending" }), "500 liye, 200 baaki"],
    [update({}), "hello"],
    [update({ status: "completed" }, "undo"), "x"],
  ];
  for (const [u, text] of cases) {
    const before = structuredClone(u);
    const r = check(u, text, TEAM_CTX);
    assert.deepEqual(u, before);
    if ("u" in r) {
      assert.notEqual(r.u, u);
      assert.notEqual(r.u.fields, u.fields);
      assert.notEqual(r.u.fields.parts, u.fields.parts);
    }
  }
});

test("reply 33 is never returned in P0", () => {
  for (const intent of ["update_job", "correct", "confirm_jobs", "new_job"] as const) {
    const r = check(update({ status: "completed" }, intent), "kaam ho gaya", TEAM_CTX);
    assert.ok(!("reject" in r && r.reject === 33));
  }
});

test("a new job keeps a complaint made of the transcript's words and drops an invented one", () => {
  const text = "Naya job, Verma ji ki Activa, self start nahi ho raha";
  const u = emptyUnderstood("new_job");
  u.fields.complaint = "self start nahi ho raha";
  const ok = check(u, text, TEAM_CTX);
  assert.ok("u" in ok && ok.u.fields.complaint === "self start nahi ho raha");
  u.fields.complaint = "engine replaced for free";
  const bad = check(u, text, TEAM_CTX);
  assert.ok("u" in bad && bad.u.fields.complaint === null);
});

test("a correction keeps only a value that was said", () => {
  const text = "Nahi, amount barah sau hai";
  const u = emptyUnderstood("correct");
  u.correct = { field: "amount", value: 1200 };
  const ok = check(u, text, TEAM_CTX);
  assert.ok("u" in ok && ok.u.correct?.value === 1200);
  u.correct = { field: "amount", value: 9000 };
  const bad = check(u, text, TEAM_CTX);
  assert.ok("u" in bad && bad.u.correct === null);
  u.correct = { field: "work_done", value: "replaced the engine" };
  const text2 = check(u, text, TEAM_CTX);
  assert.ok("u" in text2 && text2.u.correct === null);
});

test("two amounts: the kind comes from the rules, as the payment does, never from the model", () => {
  const text = "Sharma ji ki Swift, 500 liye, 200 baaki";
  const r = check(update({ amount: 500, amount_kind: "estimate" }), text, TEAM_CTX);
  assert.ok("u" in r && r.u.fields.amount_kind === "charged");
});

// ---------------------------------------------------------------- the model's output (review findings 1 to 3, 5)

/** The model's raw answer: a reading of RAJU_WORK by default, with the target and fields given. */
function raw(
  target: Partial<Understood["target"]> = {},
  fields: Partial<Understood["fields"]> = {},
  intent: Understood["intent"] = "update_job",
): Understood {
  const u = emptyUnderstood(intent);
  Object.assign(u.target, { named: true }, target);
  Object.assign(u.fields, { work_done: "naye brake pad laga diye" }, fields);
  return u;
}
const target = (u: Understood | null) => u?.target;

test("model: alternatives count only when the transcript names them; an unnamed pick stays alone", () => {
  // Khan sahab's Splendor and Verma ji's Activa: nothing of either was said
  assert.deepEqual(
    target(checkModelOutput(raw({ alternatives: ["v3", "v10"] }), RAJU_WORK, TEAM_CTX))
      ?.alternatives,
    [],
  );
  assert.deepEqual(
    target(checkModelOutput(raw({ alternatives: ["v1", "v2"] }), RAJU_WORK, TEAM_CTX))
      ?.alternatives,
    ["v1", "v2"],
  );
  // an unnamed pick next to named alternatives is dropped: alone, it is the one the speaker is asked about
  const t = target(
    checkModelOutput(raw({ ref: "v3", alternatives: ["v1", "v2"] }), RAJU_WORK, TEAM_CTX),
  );
  assert.deepEqual([t?.ref, t?.alternatives], [null, ["v1", "v2"]]);
  const alone = target(checkModelOutput(raw({ ref: "v3" }), RAJU_WORK, TEAM_CTX));
  assert.deepEqual([alone?.ref, alone?.alternatives], [null, ["v3"]]);
});

test("model: a job number counts only when it was said", () => {
  const text = "naye brake pad laga diye";
  assert.equal(
    target(checkModelOutput(raw({ job_number: 141 }), text, TEAM_CTX))?.job_number,
    null,
  );
  const said = target(
    checkModelOutput(raw({ job_number: 141, named: false }), `job 141, ${text}`, TEAM_CTX),
  );
  assert.deepEqual([said?.job_number, said?.named], [141, true]);
  assert.equal(
    target(checkModelOutput(raw({ job_number: 140 }), `job 141, ${text}`, TEAM_CTX))?.job_number,
    null,
  );
});

test("model: a named entry is named, whatever the model says", () => {
  const t = target(checkModelOutput(raw({ ref: "v1", named: false }), RAJU_WORK, TEAM_CTX));
  assert.deepEqual([t?.ref, t?.named], ["v1", true]);
});

test("model: an undo is left to the rules", () => {
  assert.equal(checkModelOutput(raw({}, {}, "undo"), "MCB badla", TEAM_CTX), null);
});

test("model: names, place and plate count only when they were said", () => {
  const t = target(
    checkModelOutput(
      raw({
        customer_said: "Verma ji",
        vehicle_said: "Activa",
        place_said: "Sector 12",
        plate_last4: "5678",
      }),
      RAJU_WORK,
      TEAM_CTX,
    ),
  );
  assert.deepEqual(
    [t?.customer_said, t?.vehicle_said, t?.place_said, t?.plate_last4],
    [null, null, null, null],
  );
  const ok = target(
    checkModelOutput(
      raw({ ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift", plate_last4: "1234" }),
      "Sharma ji ki 1234 wali Swift, naye brake pad laga diye",
      TEAM_CTX,
    ),
  );
  assert.deepEqual(
    [ok?.customer_said, ok?.vehicle_said, ok?.plate_last4],
    ["Sharma ji", "Swift", "1234"],
  );
  // the model writes names in Latin letters; a Devanagari transcript still says them
  const deva = target(
    checkModelOutput(
      raw({ ref: "v1", customer_said: "Sharma ji", vehicle_said: "Swift" }, { work_done: null }),
      "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए",
      TEAM_CTX,
    ),
  );
  assert.deepEqual([deva?.customer_said, deva?.vehicle_said], ["Sharma ji", "Swift"]);
});

test("model: on a solo account a name said with no ref is matched strictly against the customers first", () => {
  const solo = target(
    checkModelOutput(
      raw({ customer_said: "Sharma ji" }, { work_done: "MCB badla" }),
      "Sharma ji ke ghar MCB badla",
      SOLO_CTX,
    ),
  );
  assert.deepEqual([solo?.ref, solo?.alternatives], ["c1", []]);
  const fresh = target(
    checkModelOutput(
      raw({ customer_said: "Reddy ji" }, { work_done: "MCB badla" }),
      "Reddy ji ke ghar MCB badla",
      SOLO_CTX,
    ),
  );
  assert.deepEqual([fresh?.ref, fresh?.customer_said], [null, "Reddy ji"]);
});

test("model: an empty or blank text is not said", () => {
  const u = checkModelOutput(
    raw({ ref: "v1", customer_said: "  " }, { work_done: "", diagnosis: " ", status: "completed" }),
    RAJU_WORK,
    TEAM_CTX,
  );
  assert.deepEqual(
    [u?.target.customer_said, u?.fields.work_done, u?.fields.diagnosis],
    [null, null, null],
  );
  const blank = checkModelOutput(raw({ ref: "v1" }, { work_done: "" }), RAJU_WORK, TEAM_CTX);
  assert.ok(blank);
  assert.deepEqual(check(blank, RAJU_WORK, TEAM_CTX), { reject: 19 });
});

test("a pair follows its field: dropped with it, and the transcript's pair when the transcript becomes the work", () => {
  const text = "Swift mein pad badle";
  const u = update({ work_done: "engine khol diya", needs: "Swift" });
  u.translations = {
    transcript: { hi: "स्विफ्ट में पैड बदले", en: "Changed the pads on the Swift" },
    work_done: { hi: "इंजन खोल दिया", en: "Opened the engine" },
    needs: { hi: "स्विफ्ट", en: "Swift" },
  };
  const r = check(u, text, TEAM_CTX);
  assert.ok("u" in r);
  assert.equal(r.u.fields.work_done, text);
  assert.deepEqual(r.u.translations, {
    transcript: { hi: "स्विफ्ट में पैड बदले", en: "Changed the pads on the Swift" },
    work_done: { hi: "स्विफ्ट में पैड बदले", en: "Changed the pads on the Swift" },
    needs: { hi: "स्विफ्ट", en: "Swift" },
  });
});

test("hindiOk and englishOk: one script per side, digits and units allowed", () => {
  assert.ok(hindiOk("नया एमसीबी लगाया, 450 रुपये"));
  assert.ok(hindiOk("2 kg तार"));
  assert.ok(!hindiOk("नया MCB लगाया"));
  assert.ok(!hindiOk("450"));
  assert.ok(englishOk("Fitted a new MCB, ₹450"));
  assert.ok(!englishOk("Fitted नया MCB"));
});

test("an invented work line loses its pair even when the transcript has none", () => {
  const text = "Swift mein pad badle";
  const u = update({ work_done: "engine khol diya" });
  u.translations = { work_done: { hi: "इंजन खोल दिया", en: "Opened the engine" } };
  const r = check(u, text, TEAM_CTX);
  assert.ok("u" in r);
  assert.equal(r.u.fields.work_done, text);
  assert.deepEqual(r.u.translations, {});
});

test("P1 item 10: the model's parts_cost stays only when the rules find it as a cost", () => {
  const text = "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye";
  const u = update({
    work_done: "Naya MCB lagaya",
    amount: 450,
    amount_kind: "charged",
    parts_cost: 180,
  });
  const ok = check(u, text, SOLO_CTX);
  assert.ok("u" in ok);
  assert.deepEqual([ok.u.fields.amount, ok.u.fields.parts_cost, ok.notes], [450, 180, []]);
  // a cost never said, or the price read as the cost, is dropped and the price still saves
  // (the money guard then reads the cost the words say: "MCB 180 ka aaya")
  for (const wrong of [250, 450]) {
    const r = check({ ...u, fields: { ...u.fields, parts_cost: wrong } }, text, SOLO_CTX);
    assert.ok("u" in r);
    assert.deepEqual([r.u.fields.amount, r.u.fields.parts_cost], [450, 180], String(wrong));
  }
  // the cost read as the price is not an amount the rules find
  const swapped = check({ ...u, fields: { ...u.fields, amount: 180 } }, text, SOLO_CTX);
  assert.ok("u" in swapped);
  // the one amount the rules read replaces it
  assert.deepEqual([swapped.u.fields.amount, swapped.notes], [450, []]);
  // a cost alone is something to save
  const alone = update({ parts_cost: 300 });
  assert.ok("u" in check(alone, "saamaan 300 ka laga", SOLO_CTX));
});

test("P1 item 10: the model's shape takes parts_cost, and an output without the key reads it as null", () => {
  const withCost = { ...raw(), fields: { ...raw().fields, parts_cost: 180 } };
  assert.equal(checkModelOutput(withCost, RAJU_WORK, TEAM_CTX)?.fields.parts_cost, 180);
  const { parts_cost: _drop, ...old } = raw().fields;
  assert.equal(
    checkModelOutput({ ...raw(), fields: old }, RAJU_WORK, TEAM_CTX)?.fields.parts_cost,
    null,
  );
  const bad = { ...raw(), fields: { ...raw().fields, parts_cost: "180" } };
  assert.equal(checkModelOutput(bad, RAJU_WORK, TEAM_CTX), null);
});

test("a status, payment, kind or due the rules do not read is not saved (the model invents none)", () => {
  const said = "job 141 oil badla 500";
  const r = check(
    update({
      work_done: "oil badla",
      amount: 500,
      amount_kind: "total",
      payment: "received",
      status: "completed",
    }),
    said,
    TEAM_CTX,
  );
  assert.ok("u" in r);
  assert.deepEqual(
    [r.u.fields.status, r.u.fields.payment, r.u.fields.amount_kind, r.u.fields.amount],
    [null, null, "total", 500], // the rules have no kind word: the model's "total" stays (a set, not an add)
  );
  // Said: kept.
  const kept = check(
    update({ amount: 500, amount_kind: "charged", payment: "received", status: "completed" }),
    "job 141, 500 rupaye liye, kaam ho gaya",
    TEAM_CTX,
  );
  assert.ok("u" in kept);
  assert.deepEqual([kept.u.fields.status, kept.u.fields.payment], ["completed", "received"]);

  const fix = update({}, "correct");
  fix.correct = { field: "status", value: "completed" };
  const c = check(fix, "nahi job 141 galat tha", TEAM_CTX);
  assert.ok("u" in c);
  assert.equal(c.u.correct, null);

  const nj = update({ complaint: "brake", due: "2026-12-25" }, "new_job");
  const n = check(nj, "naya job Gupta ji brake", TEAM_CTX);
  assert.ok("u" in n);
  assert.equal(n.u.fields.due, null);
  const kal = check(
    update({ complaint: "brake", due: "tomorrow" }, "new_job"),
    "naya job Gupta ji brake, kal tak",
    TEAM_CTX,
  );
  assert.ok("u" in kal);
  assert.equal(kal.u.fields.due, "tomorrow");
});

test("a new job's assignee from the model is kept only when the name was said", () => {
  const raw = (assignee: string) => {
    const u = update({ complaint: "brake" }, "new_job");
    u.target = { ...u.target, named: false, ref: null };
    u.fields.assignee_said = assignee;
    return u;
  };
  assert.equal(
    checkModelOutput(raw("Salim"), "naya job Gupta ji brake", TEAM_CTX)?.fields.assignee_said,
    null,
  );
  assert.equal(
    checkModelOutput(raw("Salim"), "naya job Gupta ji brake, Salim ko do", TEAM_CTX)?.fields
      .assignee_said,
    "Salim",
  );
});

// ---------------------------------------------------------------- a complaint on a job that exists is a finding
// Only a new job has a complaint; the rules file the same words as a finding. Real Groq and Gemini both filed "MCB baar
// baar trip ho raha tha" and "aage ke brake pad ghis gaye hain" as the complaint of an update, and the save dropped it.

const MCB_LINE =
  "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.";
const MCB_WORK = {
  work_done: "naya MCB lagaya",
  amount: 450,
  amount_kind: "charged" as const,
  payment: "received" as const,
};

test("an update's complaint is saved as its finding, with its pair", () => {
  const u = update({ complaint: "MCB baar baar trip ho raha tha", ...MCB_WORK });
  u.translations = {
    complaint: { hi: "एमसीबी बार-बार ट्रिप हो रहा था", en: "The MCB kept tripping" },
  };
  const r = check(u, MCB_LINE, SOLO_CTX);
  assert.ok("u" in r);
  assert.equal(r.u.fields.complaint, null);
  assert.equal(r.u.fields.diagnosis, "MCB baar baar trip ho raha tha");
  assert.deepEqual(r.u.translations, {
    diagnosis: { hi: "एमसीबी बार-बार ट्रिप हो रहा था", en: "The MCB kept tripping" },
  });
});

test("an update's complaint beside a finding: both are kept, in speech order, with both pairs", () => {
  const text =
    "Sharma ji ki Swift, brake se awaaz aa rahi hai, pad ghis gaye hain, pandrah sau ka kharcha";
  const u = update({
    complaint: "brake se awaaz aa rahi hai",
    diagnosis: "pad ghis gaye hain",
    amount: 1500,
    amount_kind: "estimate",
  });
  u.translations = {
    complaint: { hi: "ब्रेक से आवाज़ आ रही है", en: "The brake makes a noise" },
    diagnosis: { hi: "पैड घिस गए हैं", en: "The pads are worn" },
  };
  const r = check(u, text, TEAM_CTX);
  assert.ok("u" in r);
  assert.equal(r.u.fields.complaint, null);
  assert.equal(r.u.fields.diagnosis, "brake se awaaz aa rahi hai, pad ghis gaye hain");
  assert.deepEqual(r.u.translations?.diagnosis, {
    hi: "ब्रेक से आवाज़ आ रही है, पैड घिस गए हैं",
    en: "The brake makes a noise, The pads are worn",
  });
  assert.equal(r.u.translations?.complaint, undefined);
});

test("an update's complaint that says what the finding says is kept once", () => {
  const text = "Sharma ji ki Swift, pad ghis gaye hain, pandrah sau ka kharcha";
  const u = update({
    complaint: "pad ghis gaye hain",
    diagnosis: "pad ghis gaye hain",
    amount: 1500,
    amount_kind: "estimate",
  });
  const r = check(u, text, TEAM_CTX);
  assert.ok("u" in r);
  assert.equal(r.u.fields.diagnosis, "pad ghis gaye hain");
  assert.equal(r.u.fields.complaint, null);
});

test("an update whose only text was filed as a complaint still has something to save", () => {
  const r = check(
    update({ complaint: "brake se awaaz aa rahi hai" }),
    "Sharma ji ki Swift, brake se awaaz aa rahi hai",
    TEAM_CTX,
  );
  assert.ok("u" in r, "not rejected with reply 19");
  assert.equal(r.u.fields.diagnosis, "brake se awaaz aa rahi hai");
});

test("a new job keeps its complaint as the complaint", () => {
  const r = check(
    update({ complaint: "chain se awaaz aa rahi hai" }, "new_job"),
    "Mehta ji ki Splendor, chain se awaaz aa rahi hai, naya job",
    TEAM_CTX,
  );
  assert.ok("u" in r);
  assert.equal(r.u.fields.complaint, "chain se awaaz aa rahi hai");
  assert.equal(r.u.fields.diagnosis, null);
});

// R1 #6 (28 Nov review): a model dropped the "nahi" out of the middle of the work: "brake pad nahi badla" was saved as
// "brake pad badla", the opposite of what was said.
test("a text field that leaves out a 'nahi' from between its own words gets the transcript's words back", () => {
  const said = "Sharma ji ki Swift, brake pad nahi badla";
  const u = update({ work_done: "brake pad badla" });
  u.translations = { work_done: { hi: "ब्रेक पैड बदला", en: "Brake pad changed" } };
  const r = check(u, said, TEAM_CTX);
  assert.ok("u" in r);
  if (!("u" in r)) return;
  assert.equal(r.u.fields.work_done, "brake pad nahi badla");
  assert.equal(r.u.translations?.work_done, undefined, "the pair translated the other meaning");

  // a "nahi" that belongs to another clause is not this field's business
  const other = check(
    update({ work_done: "brake pad badla", needs: "clutch nahi mila" }),
    "Sharma ji ki Swift, brake pad badla, clutch nahi mila",
    TEAM_CTX,
  );
  assert.ok("u" in other);
  if ("u" in other) assert.equal(other.u.fields.work_done, "brake pad badla");

  // in Devanagari too
  const deva = check(
    update({ work_done: "ब्रेक पैड बदला" }),
    "शर्मा जी की स्विफ्ट, ब्रेक पैड नहीं बदला",
    TEAM_CTX,
  );
  assert.ok("u" in deva);
  if ("u" in deva) assert.equal(deva.u.fields.work_done, "ब्रेक पैड नहीं बदला");
});

// R1 #7: a field made of the transcript's words was never checked for length, so one word repeated 50,000 times passed
// the words check and was saved: 320 KB in a job's work.
test("a text field longer than the sentence is invented: it is dropped and the transcript is the work", () => {
  const said = "Sharma ji ki Swift, brake pad badla";
  const huge = "brake pad badla ".repeat(20_000).trim();
  const r = check(update({ work_done: huge, diagnosis: huge, needs: huge }), said, TEAM_CTX);
  assert.ok("u" in r);
  if (!("u" in r)) return;
  assert.equal(r.u.fields.work_done, said);
  assert.equal(r.u.fields.diagnosis, null);
  assert.equal(r.u.fields.needs, null);
  // a word said once is used once
  const twice = check(update({ work_done: "brake brake pad badla" }), said, TEAM_CTX);
  assert.ok("u" in twice);
  if ("u" in twice) assert.equal(twice.u.fields.work_done, said);
  // but a word said twice may be used twice
  const ok = check(
    update({ work_done: "pad badla, pad bhi" }),
    "brake pad badla, pad bhi",
    TEAM_CTX,
  );
  assert.ok("u" in ok);
  if ("u" in ok) assert.equal(ok.u.fields.work_done, "pad badla, pad bhi");
});

test("a translation of a sentence with a 'nahi' must be negative on each side, or that side is dropped", () => {
  const said = "Sharma ji ki Swift, brake pad nahi badla";
  const u = update({ work_done: "brake pad nahi badla" });
  u.translations = {
    transcript: {
      hi: "शर्मा जी की स्विफ्ट, ब्रेक पैड बदला",
      en: "Sharma ji's Swift, brake pad was not changed",
    },
    work_done: { hi: "ब्रेक पैड नहीं बदला", en: "Brake pad replaced" },
  };
  const r = check(u, said, TEAM_CTX);
  assert.ok("u" in r);
  if (!("u" in r)) return;
  assert.deepEqual(r.u.translations?.transcript, {
    en: "Sharma ji's Swift, brake pad was not changed",
  });
  assert.deepEqual(r.u.translations?.work_done, { hi: "ब्रेक पैड नहीं बदला" });
  // a sentence with no "nahi" keeps its pair as it is
  const plain = update({ work_done: "brake pad badla" });
  plain.translations = { work_done: { hi: "ब्रेक पैड बदला", en: "Brake pad replaced" } };
  const p = check(plain, "Sharma ji ki Swift, brake pad badla", TEAM_CTX);
  assert.ok("u" in p);
  if ("u" in p)
    assert.deepEqual(p.u.translations?.work_done, { hi: "ब्रेक पैड बदला", en: "Brake pad replaced" });
});

// ---------------------------------------------------------------- Phase 4: what a model gets wrong, and the check that holds

test("a model's amount that is really a phone number, a job number, a count or a time is dropped", () => {
  const cases: [string, number, string][] = [
    ["Sharma ji ki Swift ka number 9876543210 hai", 9876543210, "number"],
    ["job 141 ka kaam ho gaya", 141, "kaam ho gaya"],
    ["Sharma ji ki Swift ke 4 tyre badle", 4, "4 tyre badle"],
    ["Sharma ji ki Swift kal 3 baje aayegi, brake dekhna hai", 3, "brake dekhna hai"],
  ];
  for (const [text, amount, work] of cases) {
    const r = check(update({ work_done: work, amount, amount_kind: "charged" }), text, TEAM_CTX);
    assert.ok("u" in r && r.u.fields.amount === null, text);
  }
});

test("a model's 'completed' on a sentence said of tomorrow is not kept", () => {
  const r = check(
    update({ work_done: "kaam", status: "completed" }),
    "Sharma ji ki Swift ka kaam kal complete karenge",
    TEAM_CTX,
  );
  assert.ok("u" in r && r.u.fields.status === null);
});

test("a model's plate digits as the amount are dropped", () => {
  const r = check(
    update({ work_done: "brake pad badla", amount: 4521, amount_kind: "charged" }),
    "Sharma ji ki Swift DL 4521 ka brake pad badla",
    TEAM_CTX,
  );
  assert.ok("u" in r && r.u.fields.amount === null);
});

test("an amount above ten lakh is dropped, not saved as a bill (real run, 29 Nov)", () => {
  const r = check(
    update({ work_done: "brake pad", amount: 99_999_999, amount_kind: "charged" }),
    "Sharma ji ki Swift, brake pad, 99999999 rupaye",
    TEAM_CTX,
  );
  assert.ok("u" in r);
  assert.deepEqual([r.u.fields.amount, r.notes], [null, ["amount_dropped"]]);
});

test("filler with no name, amount or anything else is rejected, not saved as a job (real run, 29 Nov)", () => {
  for (const said of ["kar diya", "ho gaya", "theek hai"]) {
    const u = update({ work_done: said });
    u.target.named = false;
    u.target.ref = null;
    assert.deepEqual(check(u, said, SOLO_CTX), { reject: 19 }, said);
  }
  const named = check(update({ work_done: "kar diya" }), "Sharma ji ka kar diya", SOLO_CTX);
  assert.ok("u" in named || "reject" in named);
});

test("model: a filler word ('aur') is not the customer 'Rao ji' (live, 29 Nov)", () => {
  const t = target(
    checkModelOutput(
      raw({ ref: "c6", customer_said: "Nair ji" }),
      "Nair ji ne 150 aur diye",
      SOLO_CTX,
    ),
  );
  assert.equal(t?.ref, "c6");
  assert.deepEqual(t?.alternatives, []);
});

test("several amounts said: a model reading made of the numbers said, with the sums right, is kept", () => {
  const text = "Sharma ji ke brake 200 pad 300 tyre 400 total 3000 paid 2500";
  const model = () => {
    const u = update({
      work_done: "brake pad tyre",
      amount: 3000,
      amount_kind: "total",
      parts_cost: 900,
    });
    u.paid_now = 2500;
    u.cost_items = [
      { description: "brake", amount: 200 },
      { description: "pad", amount: 300 },
      { description: "tyre", amount: 400 },
    ];
    return u;
  };
  // "brake 200 pad 300 tyre 400" has no cost or charge word: the 900 may be the costs or the bill's lines, so even a
  // reading whose sums hold is asked about (owner's rule, 8 Dec), and nothing is saved on a guess
  const asked = check(model(), text, TEAM_CTX);
  assert.ok("u" in asked);
  assert.equal(asked.u.fields.amount, null);
  assert.ok((asked.u.money_ask?.length ?? 0) > 0);
  assert.equal(asked.u.money_ask?.[0]?.bill, 3000);
  // said with cost words, the same reading stands
  const said = "Sharma ji ke brake 200 laga pad 300 laga tyre 400 laga total 3000 paid 2500";
  const kept = check(model(), said, TEAM_CTX);
  assert.ok("u" in kept);
  assert.deepEqual(
    [kept.u.fields.amount, kept.u.paid_now, kept.u.fields.parts_cost, kept.notes],
    [3000, 2500, 900, []],
  );
  // a cost that was not said, or money received above the bill, is not kept
  const bad = model();
  bad.paid_now = 3500;
  const r = check(bad, said, TEAM_CTX);
  assert.ok("u" in r);
  assert.notEqual(r.u.paid_now, 3500);
});
