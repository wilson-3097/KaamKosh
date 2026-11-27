import assert from "node:assert/strict";
import { test } from "node:test";
import * as r from "./reply.ts";

const base: r.SaveFacts = {
  customer: "Sharma ji",
  vehicle: "Swift",
  jobNumber: 141,
  diagnosis: null,
  work: null,
  needs: null,
  amount: null,
  kind: null,
  payment: null,
  status: null,
};

test("reply 2: a solo job", () => {
  const f = {
    ...base,
    vehicle: null,
    jobNumber: null,
    diagnosis: "MCB baar baar trip ho raha tha",
    work: "naya MCB lagaya",
    amount: 450,
    kind: "charged" as const,
    payment: "received" as const,
  };
  assert.equal(r.r2(f).en, "Saved for Sharma ji: finding, work done, ₹450 charged, received.");
});

test("reply 1: a finding with a need and an estimate", () => {
  const f = {
    ...base,
    diagnosis: "aage ke brake pad ghis gaye hain",
    needs: "naye lagane padenge",
    amount: 1500,
    kind: "estimate" as const,
  };
  assert.equal(r.r1(f).en, "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1500 estimate.");
});

test("reply 1: work done, charged, completed", () => {
  const f = {
    ...base,
    work: "naye brake pad laga diye",
    amount: 1500,
    kind: "charged" as const,
    status: "completed" as const,
  };
  assert.equal(
    r.r1(f).en,
    "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed.",
  );
});

test("reply 1: a payment note", () => {
  const f = { ...base, amount: 1500, kind: "payment" as const, payment: "received" as const };
  assert.equal(r.r1(f).en, "Saved on job 141 (Sharma ji, Swift): payment note, ₹1500 received.");
  assert.equal(r.r1(f).hi, "Sharma ji, Swift: 1500 रुपये मिले। Save हो गया।");
});

test("reply 1: a status only", () => {
  const f = {
    ...base,
    customer: "Khan sahab",
    vehicle: "Splendor",
    jobNumber: 139,
    status: "waiting_parts" as const,
  };
  assert.equal(r.r1(f).en, "Saved on job 139 (Khan sahab, Splendor): waiting for parts.");
});

test("reply 1: a payment with no amount", () => {
  assert.equal(
    r.r1({ ...base, payment: "pending" }).en,
    "Saved on job 141 (Sharma ji, Swift): payment pending.",
  );
  assert.match(r.r1({ ...base, payment: "pending" }).hi, /पैसे बाकी/);
});

test("reply 2 with no customer starts with Saved and काम", () => {
  const f = {
    ...base,
    customer: null,
    vehicle: null,
    jobNumber: null,
    work: "naya switch",
    amount: 200,
    kind: "charged" as const,
  };
  assert.ok(r.r2(f).en.startsWith("Saved: "));
  assert.ok(r.r2(f).hi.startsWith("काम:"));
});

test("a job made from an update says so first", () => {
  const f = { ...base, newJob: true, jobNumber: 142, work: "x" };
  assert.ok(r.r1(f).en.startsWith("New job 142. Saved on job 142"));
  assert.ok(r.r1(f).hi.startsWith("नया job 142।"));
});

test("the Hindi uses the spoken name when there is one", () => {
  const f = { ...base, customerSpoken: "शर्मा जी", vehicleSpoken: "स्विफ्ट", work: "x" };
  assert.match(r.r1(f).hi, /शर्मा जी/);
  assert.doesNotMatch(r.r1(f).hi, /Sharma ji/);
  assert.match(r.r1(f).en, /Sharma ji/);
});

test("the plain English lines of the other replies", () => {
  assert.equal(r.r7(2, "x").en, "2 earlier visits. The last one is read out.");
  assert.equal(r.r8(2, "x").en, "2 earlier jobs. The last one is read out.");
  assert.equal(r.r15("Sharma ji", null, "update").en, "Removed the last change on Sharma ji.");
  assert.equal(r.r12(2).en, "2 jobs match. Open one and say it again.");
  assert.equal(r.r3(2300).en, "Job total ₹2300.");
  assert.equal(r.r4().en, "Amount not understood. Say it again.");
  assert.equal(r.r5(500).en, "Two amounts heard. Kept ₹500.");
  assert.equal(
    r.r6("Raju", "x", "in_progress", 2).en,
    "Raju reported this. Status: in progress. 2 earlier visits.",
  );
  assert.equal(r.r6("Raju", "x", "in_progress", 0).en, "Raju reported this. Status: in progress.");
});

test("the English column of 4.5, exactly", () => {
  assert.equal(r.r9().en, "First visit. No earlier work found.");
  assert.equal(r.r10().en, "No work found under that name.");
  assert.equal(r.r11().en, "Whose? Say the name.");
  assert.equal(r.r13().en, "No open job by that name.");
  assert.equal(r.r14().en, "Which job? Open one, or say the customer's name.");
  assert.equal(r.r16().en, "Nothing to remove.");
  assert.equal(r.r17("Sharma ji", null).en, "That job changed since. Say a new update.");
  assert.equal(r.r19().en, "Not understood. Nothing was saved.");
  assert.equal(r.r20().en, "Nothing heard. Hold the phone closer.");
  assert.equal(r.r21().en, "Not available yet.");
  assert.equal(r.r39().en, "No answer for that yet.");
  assert.equal(r.REPLY_22.en, "No network. Retry, or type.");
  assert.equal(r.REPLY_23.en, "No microphone here. Type instead.");
});

test("the history Hindi lines end with the work", () => {
  assert.equal(r.r7(2, "clutch plate badli").hi, "2 बार आई थी, पिछली बार clutch plate badli।");
  assert.equal(
    r.r8(2, "pankhe ka regulator badla").hi,
    "2 बार गए थे, पिछली बार pankhe ka regulator badla।",
  );
  assert.equal(r.r7(1, null).hi, "1 बार आई थी।");
});

test("no reply holds undefined, null or two commas, whatever was left out", () => {
  const bits = [
    { diagnosis: "ghis gaye" },
    { work: "pad badle" },
    { needs: "naye chahiye" },
    { amount: 1500, kind: "charged" as const },
    { payment: "received" as const },
    { status: "completed" as const },
  ];
  for (let mask = 0; mask < 1 << bits.length; mask++) {
    const f = bits.reduce((acc, b, i) => (mask & (1 << i) ? Object.assign(acc, b) : acc), {
      ...base,
    });
    for (const make of [r.r1, r.r2]) {
      for (const text of [make(f).hi, make(f).en]) {
        assert.doesNotMatch(text, /undefined|null|,\s*,|:\s*,|,\s*[.।]/, `${mask}: ${text}`);
        assert.ok(text.length > 0);
      }
      assert.match(make(f).hi, /[।?]$/);
      if (f.amount) assert.match(make(f).hi, /1500/);
    }
  }
});

test("the P1 item 1 lines", () => {
  assert.equal(r.r24(142, "Verma ji", "वर्मा जी").en, "New job 142 for Verma ji.");
  assert.match(r.r24(142, "Verma ji", "वर्मा जी").hi, /वर्मा जी.*142/);
  const verma = { customer: "Verma ji", vehicle: "Activa" };
  assert.equal(r.r25(verma).en, "No open job for this vehicle. Start a new one?");
  assert.equal(r.r26("Reddy ji", "Baleno").en, "Not found. Start a new job for Reddy ji?");
  assert.equal(r.r27(verma).en, "A job is already open for this vehicle. Add to it?");
  assert.equal(r.r28().en, "Which job?");
  assert.equal(r.r29().en, "Say the customer or the vehicle.");
  for (const line of [
    r.r25(verma),
    r.r26("Reddy ji", null),
    r.r27({ customer: null, vehicle: null }),
  ])
    assert.doesNotMatch(line.hi, /undefined|null|^ /);
});

test("English count lines take the singular for one", () => {
  assert.equal(
    r.r6("Raju", "x", "in_progress", 1).en,
    "Raju reported this. Status: in progress. 1 earlier visit.",
  );
  assert.equal(r.r7(1, "x").en, "1 earlier visit. The last one is read out.");
  assert.equal(r.r8(1, "x").en, "1 earlier job. The last one is read out.");
  assert.equal(r.r12(1).en, "1 job matches. Open one and say it again.");
  assert.equal(r.r34("open", 1).en, "1 job is open.");
  assert.equal(r.r34("open", 2).en, "2 jobs are open.");
  assert.equal(r.r34("waiting_parts", 1).en, "1 job is waiting for parts.");
  assert.equal(r.r34("overdue", 1).en, "1 job is overdue.");
  assert.equal(r.r34("awaiting_ok", 1).en, "1 job awaits the OK.");
  assert.equal(r.r34("awaiting_ok", 3).en, "3 jobs await the OK.");
  assert.equal(r.r37(1).en, "1 job confirmed.");
  assert.equal(r.r37(2).en, "2 jobs confirmed.");
  assert.equal(r.r38(1).en, "Withdrew the OK on 1 job.");
  assert.equal(r.r38(2).en, "Withdrew the OK on 2 jobs.");
});
