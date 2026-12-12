import assert from "node:assert/strict";
import { test } from "node:test";
import type { Line } from "@kaamkosh/shared/strings";
import * as strings from "@kaamkosh/shared/strings";
import * as r from "./reply.ts";

// kn, bn, ta are checked in localise.test.ts; these tests compare the two original languages.
const hiEn = (l: Line) => ({ hi: l.hi, en: l.en });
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
  assert.equal(r.r1(f).en, "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1,500 estimate.");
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
    "Saved on job 141 (Sharma ji, Swift): work done, ₹1,500 charged, completed.",
  );
});

test("reply 1: a payment note", () => {
  const f = { ...base, amount: 1500, kind: "payment" as const, payment: "received" as const };
  assert.equal(r.r1(f).en, "Saved on job 141 (Sharma ji, Swift): payment note, ₹1,500 received.");
  assert.equal(r.r1(f).hi, "Sharma ji, Swift: 1,500 रुपये मिले। सेव हो गया।");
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
  assert.ok(r.r1(f).hi.startsWith("नया जॉब 142।"));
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
  assert.equal(r.r3(2300).en, "Job total ₹2,300.");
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
  assert.equal(r.REPLY_22.en, "No network.");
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
      if (f.amount) assert.match(make(f).hi, /1,500/);
    }
  }
});

test("the P1 item 1 lines", () => {
  assert.equal(r.r24(142, "Verma ji", "वर्मा जी").en, "New job 142 for Verma ji.");
  assert.match(r.r24(142, "Verma ji", "वर्मा जी").hi, /वर्मा जी.*142/);
  const verma = { customer: "Verma ji", vehicle: "Activa" };
  assert.equal(r.r25(verma).en, "No open job for Verma ji's Activa. Start a new one?");
  assert.equal(r.r26("Reddy ji", "Baleno").en, "Not found. Start a new job for Reddy ji?");
  assert.equal(r.r27(verma).en, "A job is already open for Verma ji's Activa. Add to it?");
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

// ---------------------------------------------------------------- one script per screen (v2)

const STATUSES = ["new", "in_progress", "waiting_parts", "completed"] as const;
const facts: r.SaveFacts[] = [];
for (const kind of ["charged", "estimate", "total", "payment", null] as const)
  for (const payment of ["received", "pending", null] as const)
    for (const status of [...STATUSES.slice(1), null] as const)
      for (const amount of [1500, null])
        facts.push({
          customer: "Sharma ji",
          customerSpoken: "शर्मा जी",
          vehicle: "Swift",
          vehicleSpoken: "स्विफ्ट",
          jobNumber: 141,
          newJob: amount === null,
          diagnosis: "आगे के ब्रेक पैड घिस गए हैं",
          work: kind === "charged" ? "नए ब्रेक पैड लगा दिए" : null,
          needs: kind === "estimate" ? "नए लगाने पड़ेंगे" : null,
          amount,
          kind,
          payment,
          status,
        });
facts.push({ ...(facts[0] as r.SaveFacts), customer: null, customerSpoken: null, vehicle: null });
// P1 item 10: a parts cost beside a price, and alone
facts.push(
  { ...(facts[0] as r.SaveFacts), cost: 250 },
  { ...(facts[0] as r.SaveFacts), amount: null, kind: null, payment: null, cost: 250 },
);
const named = {
  customer: "Verma ji",
  customerSpoken: "वर्मा जी",
  vehicle: "Activa",
  vehicleSpoken: "एक्टिवा",
};
const counts = ["open", "overdue", "waiting_parts", "awaiting_ok"] as const;
const fields = ["amount", "status", "work_done", "diagnosis", "customer", "vehicle", "complaint"];

/** Every export of reply.ts with the values it is called with. An export missing here fails the test. */
const CALLS: Record<string, unknown[][]> = {
  r1: facts.map((f) => [f]),
  r2: facts.map((f) => [f]),
  rAdd: facts.map((f) => [f]),
  addedConfirmed: [[140]],
  addedReadBack: facts.map((f) => [r.rAdd(f)]),
  r3: [[2300]],
  r4: [[]],
  r5: [[500]],
  r30: [["शर्मा जी की गाड़ी, काम चालू"]],
  r6: STATUSES.flatMap((st) => [0, 1, 2].map((n) => ["Raju", "नए ब्रेक पैड लगा दिए", st, n, "राजू"])),
  r7: [
    [2, "क्लच प्लेट बदली"],
    [1, null],
  ],
  r8: [
    [2, "पंखे का रेगुलेटर बदला"],
    [1, null],
  ],
  r9: [[]],
  r10: [[]],
  r11: [[]],
  r12: [[1], [2]],
  r13: [[]],
  r14: [[]],
  r15: (["update", "naya job", "badlav", "confirm"] as const).flatMap((k) => [
    ["Sharma ji", "शर्मा जी", k],
    [null, null, k],
  ]),
  r16: [[]],
  r17: [
    ["Sharma ji", "शर्मा जी"],
    [null, null],
  ],
  r18: [[]],
  r19: [[]],
  r20: [[]],
  r21: [[]],
  r24: [
    [142, "Verma ji", "वर्मा जी"],
    [142, null, null],
  ],
  r25: [[named], [{ customer: null, vehicle: null }]],
  r26: [
    ["वर्मा जी", "एक्टिवा"],
    ["रेड्डी जी", null],
  ],
  r27: [[named], [{ customer: null, vehicle: null }]],
  forThem: [[named], [{ customer: null, vehicle: null }]],
  r28: [[]],
  r29: [[]],
  r31: fields.flatMap((field) => [
    [
      { ...named, jobNumber: 141 },
      field,
      field === "status" ? "in_progress" : "1500",
      field === "status" ? "completed" : "1200",
    ],
    [{ customer: null, vehicle: null, jobNumber: 141 }, field, null, "1200"],
  ]),
  r32: [[]],
  r33: [[]],
  noSuchFigure: [[500]],
  receivedOverBill: [[800, 700]],
  billToo: [[800]],
  keptFigures: [[]],
  whichFigure: [[500]],
  otherJobOnPage: [[141]],
  hisaabNotYours: [[]],
  r34: counts.flatMap((t) => [
    [t, 0],
    [t, 1],
    [t, 2],
  ]),
  r36: [[3, 1, 2]],
  dayLine: [[2, 6, 1]],
  samePayment: [[2400]],
  didYouMean: [
    ["रेड्डी जी", "तिवारी जी"],
    ["रेड्डी जी", null],
  ],
  whoFor: [[]],
  askAmount: [[]],
  askWhichAmount: [[]],
  amountUnusual: [[50000, 1200]],
  r37: [[0], [1], [2]],
  r38: [[1], [2]],
  r39: [[]],
  r35: [
    [0, 0],
    [1, 400],
    [2, 3800],
  ],
  nothingPending: [[]],
  noBill: [[]],
  dueNoted: [
    ["Tiwari ji", "तिवारी जी", 114, 1200],
    ["Tiwari ji", "Tiwari ji", 114, 1200],
  ],
  costDecided: [
    [
      {
        customer: "Khan sahab",
        customerSpoken: "खान साहब",
        vehicle: "Splendor",
        vehicleSpoken: "स्प्लेंडर",
        jobNumber: 139,
      },
      1800,
      null,
    ],
    [
      { customer: "Khan sahab", customerSpoken: "खान साहब", vehicle: null, jobNumber: 139 },
      null,
      "not_needed",
    ],
  ],
  costNone: [[]],
  costAnswered: [[]],
  costOtherAmount: [[1800]],
  costWhy: [[]],
  scheduled: [
    [
      {
        customer: "Sharma ji",
        customerSpoken: "शर्मा जी",
        vehicle: "WagonR",
        vehicleSpoken: "वैगन आर",
        jobNumber: 140,
      },
      { name: "Raju", spoken: "राजू" },
      "tomorrow",
    ],
    [
      {
        customer: "Sharma ji",
        customerSpoken: "शर्मा जी",
        vehicle: "WagonR",
        vehicleSpoken: "वैगन आर",
        jobNumber: 140,
      },
      null,
      "day_after",
    ],
  ],
  notByVoice: [[]],
};

test("a schedule said by voice reads back who and by when", () => {
  const job = {
    customer: "Sharma ji",
    customerSpoken: "शर्मा जी",
    vehicle: "WagonR",
    vehicleSpoken: "वैगन आर",
    jobNumber: 140,
  };
  assert.deepEqual(hiEn(r.scheduled(job, { name: "Raju", spoken: "राजू" }, "tomorrow")), {
    hi: "शर्मा जी, वैगन आर: राजू को दिया, कल तक।",
    en: "Job 140 (Sharma ji, WagonR): given to Raju, due tomorrow.",
  });
});

test("every Hindi reply is Devanagari only: no Latin letter but the digits (v2 rule 2)", () => {
  const lines: [string, Line][] = [
    ["REPLY_22", r.REPLY_22],
    ["REPLY_23", r.REPLY_23],
  ];
  for (const [name, fn] of Object.entries(r)) {
    if (typeof fn !== "function") continue;
    if (name === "r12Parts") {
      for (const n of [1, 2]) {
        const p = r.r12Parts(n);
        lines.push([`${name} title`, p.title], [`${name} line`, p.line]);
      }
      continue;
    }
    const calls = CALLS[name];
    assert.ok(calls, `no sample values for ${name}`);
    for (const args of calls) lines.push([name, (fn as (...a: unknown[]) => Line)(...args)]);
  }
  for (const [name, line] of [
    ...lines,
    // A Line, or a record of Lines (REASONS, STAMPS).
    ...Object.entries(strings).flatMap(([k, v]): [string, Line][] =>
      typeof v !== "object"
        ? []
        : "hi" in v
          ? [[k, v as Line]]
          : Object.entries(v as Record<string, Line>),
    ),
  ]) {
    assert.match(line.hi, /[\u0900-\u097F]/, `${name}: ${line.hi}`);
    assert.doesNotMatch(line.hi, /[A-Za-z]/, `${name}: ${line.hi}`);
    assert.ok(line.en.length > 0, name);
  }
});

test("reply 12 comes in two parts too, drawn apart on D1", () => {
  const parts = r.r12Parts(2);
  assert.deepEqual(
    { title: hiEn(parts.title), line: hiEn(parts.line) },
    {
      title: { hi: "2 जॉब मिले", en: "2 jobs match" },
      line: { hi: "जॉब खोलकर बोलिए।", en: "Open one and say it again." },
    },
  );
  assert.equal(r.r12(2).hi, "2 जॉब मिले। जॉब खोलकर बोलिए।");
});

test("the screens' Hindi lines, word for word", () => {
  assert.equal(r.r4().hi, "रकम समझ नहीं आई, दोबारा बोलिए।"); // D4
  assert.equal(r.r5(500).hi, "दो रकम सुनीं, 500 रखी।"); // D5
  assert.equal(r.r13().hi, "इस नाम का खुला जॉब नहीं मिला।"); // D2
  assert.equal(r.r14().hi, "कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए।"); // D3
  assert.equal(r.r35(2, 3800).en, "2 jobs unpaid, ₹3,800 in all."); // reply 35
  assert.equal(r.r35(1, 400).en, "1 job unpaid, ₹400 in all.");
  assert.equal(r.r15("Sharma ji", "शर्मा जी", "update").hi, "शर्मा जी: अपडेट हटा दिया।"); // B5
  assert.equal(r.r20().hi, "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।"); // E2
  assert.equal(r.r25(named).hi, "वर्मा जी की एक्टिवा का खुला जॉब नहीं है। नया जॉब बनाऊँ?"); // G3
  assert.equal(r.r27(named).hi, "वर्मा जी की एक्टिवा का जॉब पहले से खुला है। उसी में जोड़ूँ?"); // G4
  assert.equal(r.r28().hi, "कौन सा जॉब?"); // G2
  assert.equal(r.r37(2).hi, "2 जॉब पक्के हो गए।"); // H2
  assert.equal(r.REPLY_22.hi, "नेटवर्क नहीं है।"); // E3
  assert.equal(r.REPLY_23.hi, "माइक यहाँ नहीं चलेगा, लिखिए।"); // E5
  assert.match(
    r.r1({ ...(facts[0] as r.SaveFacts), status: "waiting_parts" }).hi,
    /पार्ट्स का इंतज़ार/,
  );
  assert.match(r.r1({ ...(facts[0] as r.SaveFacts), status: "completed" }).hi, /पूरा। सेव हो गया।$/);
});
