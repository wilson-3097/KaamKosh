import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "./checks.ts";
import { TEAM_CTX } from "./fixtures.ts";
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

test("an amount that is not in the transcript is dropped; the rest is kept", () => {
  const u = update({
    work_done: "naye brake pad laga diye",
    amount: 1800,
    amount_kind: "charged",
    status: "completed",
  });
  const r = check(u, RAJU_WORK, TEAM_CTX);
  assert.deepEqual(r, {
    u: update({ work_done: "naye brake pad laga diye", status: "completed" }),
    notes: ["amount_dropped"],
  });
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
    check(update({ amount: 1800, amount_kind: "charged" }), "pandrah sau rupaye", TEAM_CTX),
    { reject: 19 },
  );
});

test("two different amounts: keep the first, take the payment from its clause", () => {
  const text = "Sharma ji ki Swift, 500 liye, 200 baaki";
  const r = check(update({ work_done: null, amount: 500, amount_kind: "charged" }), text, TEAM_CTX);
  assert.deepEqual(r, {
    u: update({ amount: 500, amount_kind: "charged", payment: "received" }),
    notes: ["two_amounts"],
  });
  // the model took the second one: the first is kept
  const second = check(
    update({ amount: 200, amount_kind: "charged", payment: "pending" }),
    text,
    TEAM_CTX,
  );
  assert.deepEqual(second, {
    u: update({ amount: 500, amount_kind: "charged", payment: "received" }),
    notes: ["two_amounts"],
  });
  // and a payment the model made up for a clause that has none is cleared
  const total = check(
    update({ amount: 2500, amount_kind: "total", payment: "received" }),
    "kul 2500 rupaye, 1000 baaki",
    TEAM_CTX,
  );
  assert.deepEqual(total, {
    u: update({ amount: 2500, amount_kind: "total" }),
    notes: ["two_amounts"],
  });
});

test("the same amount twice is one amount", () => {
  const u = update({ amount: 1500, amount_kind: "charged", payment: "received" });
  const r = check(u, "1500 rupaye, 1500 rupaye liye", TEAM_CTX);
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
