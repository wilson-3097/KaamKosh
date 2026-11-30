// kn, bn, ta, mr, te: draft, needs native review. These tests only keep the drafts whole: present, in their own script, and
// carrying the same numbers as the English line. Whether the words are right is for a native speaker.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Line } from "@kaamkosh/shared/strings";
import * as strings from "@kaamkosh/shared/strings";
import { TRADES } from "@kaamkosh/shared/trades";
import type { JobStatus, Period, SayResponse } from "@kaamkosh/shared/types";
import { OTHER_WORK_LABEL, WORK_TYPES } from "@kaamkosh/shared/workTypes";
import * as display from "../display.ts";
import { label } from "../insights/ask.ts";
import { receiptOf } from "./receipt.ts";
import * as r from "./reply.ts";
import * as ra from "./replyAsk.ts";
import { tasksRead } from "./tasksRead.ts";

const LANGS = ["kn", "bn", "ta", "mr", "te"] as const;
type L3 = (typeof LANGS)[number];
const SCRIPT: Record<L3, RegExp> = {
  kn: /\p{Script=Kannada}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
  mr: /\p{Script=Devanagari}/u,
  te: /\p{Script=Telugu}/u,
};
// Words a shop owner says in English, the names the samples carry, and the three phrases a speaker is told to say
// (the parser reads them in these words).
const ALLOWED_LATIN = new Set(
  (
    "UPI OTP GST bill job MCB AC advance discount OK " +
    "Sharma ji Swift Raju Verma Activa Reddy Baleno Tiwari Khan sahab Splendor WagonR Gupta " +
    "mera aaj ka kaam phir se hata do"
  )
    .toLowerCase()
    .split(" "),
);

function checkScript(l: L3, text: string, where: string): void {
  for (const w of text.match(/[A-Za-z]+/g) ?? [])
    assert.ok(ALLOWED_LATIN.has(w.toLowerCase()), `${where}: Latin word "${w}" in ${l}: ${text}`);
  for (const ch of text.replace(/[A-Za-z]+/g, " ")) {
    if (!/[\p{L}\p{M}]/u.test(ch)) continue; // digits, punctuation, ₹, spaces, ZWJ and ZWNJ
    assert.ok(SCRIPT[l].test(ch), `${where}: "${ch}" is not ${l} script in: ${text}`);
  }
}
/** The numbers of a text as a sorted list: "1,500" is one number; Latin digits only. */
const numbers = (t: string) =>
  (t.replace(/(\d),(?=\d)/g, "$1").match(/\d+/g) ?? []).sort((a, b) => a.localeCompare(b));

function checkLine(line: Line, where: string, opts: { script?: boolean } = {}): void {
  for (const l of LANGS) {
    const text = line[l];
    assert.ok(typeof text === "string" && text.trim() !== "", `${where}: ${l} is missing`);
    assert.doesNotMatch(text, /undefined|null|\[object/, `${where}: ${l}: ${text}`);
    if (opts.script !== false) checkScript(l, text, where);
    assert.deepEqual(numbers(text), numbers(line.en), `${where}: numbers of ${l}: ${text}`);
  }
}

// ---------------------------------------------------------------- samples, as in reply.test.ts but with Latin names

const STATUSES = ["new", "in_progress", "waiting_parts", "completed"] as const;
const facts: r.SaveFacts[] = [];
for (const kind of ["charged", "estimate", "total", "payment", null] as const)
  for (const payment of ["received", "pending", null] as const)
    for (const status of [...STATUSES.slice(1), null] as const)
      for (const amount of [1500, null])
        facts.push({
          customer: "Sharma ji",
          vehicle: "Swift",
          jobNumber: 141,
          newJob: amount === null,
          diagnosis: "aage ke brake pad ghis gaye",
          work: kind === "charged" ? "naye brake pad laga diye" : null,
          needs: kind === "estimate" ? "naye lagane padenge" : null,
          amount,
          kind,
          payment,
          status,
        });
facts.push(
  { ...(facts[0] as r.SaveFacts), customer: null, vehicle: null },
  { ...(facts[0] as r.SaveFacts), cost: 250 },
  { ...(facts[0] as r.SaveFacts), amount: null, kind: null, payment: null, cost: 250 },
);
const named = { customer: "Verma ji", vehicle: "Activa" };
const none = { customer: null, vehicle: null };
const counts = ["open", "overdue", "waiting_parts", "awaiting_ok"] as const;
const fields = ["amount", "status", "work_done", "diagnosis", "customer", "vehicle", "complaint"];
const jobNamed = { ...named, jobNumber: 139 };
const P = (en: string, kn: string, bn: string, ta: string, mr: string, te: string): Period => ({
  from: "2026-10-01",
  to: "2026-10-31",
  label_hi: en,
  label_en: en,
  label_kn: kn,
  label_bn: bn,
  label_ta: ta,
  label_mr: mr,
  label_te: te,
});
const oct = P("October", "ಅಕ್ಟೋಬರ್", "অক্টোবর", "அக்டோபர்", "ऑक्टोबर", "అక్టోబర్");
const nov = P("1–28 Nov", "1–28 ನವೆಂಬರ್", "1–28 নভেম্বর", "1–28 நவம்பர்", "1–28 नोव्हेंबर", "1–28 నవంబర్");

/** Every function export of reply.ts and replyAsk.ts, with the values it is called with. One missing fails. */
const CALLS: Record<string, unknown[][]> = {
  r1: facts.map((f) => [f]),
  r2: facts.map((f) => [f]),
  rAdd: facts.map((f) => [f]),
  addedConfirmed: [[140]],
  addedReadBack: facts.map((f) => [r.rAdd(f)]),
  r3: [[2300]],
  r4: [[]],
  r5: [[500], [1500]],
  r6: STATUSES.flatMap((st) => [0, 1, 2].map((n) => ["Raju", "x", st, n, "Raju"])),
  r7: [
    [2, "x"],
    [1, null],
  ],
  r8: [
    [2, "x"],
    [1, null],
  ],
  r9: [[]],
  r10: [[]],
  r11: [[]],
  r12: [[1], [2]],
  r13: [[]],
  r14: [[]],
  r15: (["update", "naya job", "badlav", "confirm"] as const).flatMap((k) => [
    ["Sharma ji", null, k],
    [null, null, k],
  ]),
  r16: [[]],
  r17: [["Sharma ji", null]],
  r18: [[]],
  r19: [[]],
  r20: [[]],
  r21: [[]],
  r24: [
    [142, "Verma ji", null],
    [142, null, null],
  ],
  r25: [[named], [none]],
  r26: [["Reddy ji", "Baleno"]],
  r27: [[named], [none]],
  r28: [[]],
  r29: [[]],
  r30: [["x"]],
  r31: fields.flatMap((field) => [
    [
      { ...named, jobNumber: 141 },
      field,
      field === "status" ? "in_progress" : "1500",
      field === "status" ? "completed" : "1200",
    ],
    [{ ...none, jobNumber: 141 }, field, null, "1200"],
  ]),
  r32: [[]],
  r33: [[]],
  hisaabNotYours: [[]],
  r34: counts.flatMap((t) => [0, 1, 2].map((n) => [t, n])),
  r36: [[3, 1, 2]],
  dayLine: [[2, 6, 1]],
  samePayment: [[2400]],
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
  dueNoted: [["Tiwari ji", "Tiwari ji", 114, 1200]],
  costDecided: [
    [jobNamed, 1800, null],
    [{ customer: "Khan sahab", vehicle: null, jobNumber: 139 }, null, "not_needed"],
    [jobNamed, null, "customer_refused"],
    [jobNamed, null, "wrong_amount"],
  ],
  costNone: [[]],
  costAnswered: [[]],
  costOtherAmount: [[1800]],
  costWhy: [[]],
  scheduled: [
    [{ ...named, jobNumber: 140 }, { name: "Raju", spoken: null }, "tomorrow"],
    [{ ...named, jobNumber: 140 }, null, "day_after"],
    [{ ...named, jobNumber: 140 }, { name: "Raju", spoken: null }, "today"],
  ],
  notByVoice: [[]],
  // replyAsk.ts
  r40: [
    [oct, 16900, 26, null],
    [oct, 16900, 26, 4200],
  ],
  r41: [[oct, 4200, 9]],
  r42: [[3800, 2]],
  r43: [
    [
      oct,
      { hi: "x", en: "Wiring", kn: "ವೈರಿಂಗ್", bn: "ওয়্যারিং", ta: "வயரிங்", mr: "वायरिंग", te: "వైరింగ్" },
      9000,
      4,
    ],
  ],
  r44: [
    [3, "month"],
    [1, "week"],
  ],
  r45: [
    ["earned", oct, 16900, nov, 9000],
    ["jobs", oct, 5, nov, 9],
  ],
  r46jobs: [[nov, 3]],
  r46average: [[oct, 650]],
  r47: [[]],
  r48: [[]],
  r49: [[oct]],
  r50: [
    [oct, "compare"],
    [oct, "average"],
  ],
  openChatLine: [[]],
};

/** Every Line one of the reply functions returns, by name. */
function replyLines(): [string, Line][] {
  const out: [string, Line][] = [
    ["REPLY_22", r.REPLY_22],
    ["REPLY_23", r.REPLY_23],
  ];
  for (const mod of [r, ra] as Record<string, unknown>[])
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn !== "function") continue;
      if (name === "r12Parts") {
        for (const n of [1, 2]) {
          const p = r.r12Parts(n);
          out.push([`${name} title`, p.title], [`${name} line`, p.line]);
        }
        continue;
      }
      if (name === "rupees") continue; // not a Line
      const calls = CALLS[name];
      assert.ok(calls, `no sample values for ${name}`);
      for (const args of calls) out.push([name, (fn as (...a: unknown[]) => Line)(...args)]);
    }
  return out;
}

test("(a) every reply function gives kn, bn, ta, mr and te, and its Hindi and English are still there", () => {
  const lines = replyLines();
  assert.ok(lines.length > 300);
  for (const [name, line] of lines) {
    assert.ok(line.hi.length > 0 && line.en.length > 0, name);
    for (const l of LANGS) assert.ok((line[l] ?? "").trim() !== "", `${name}: ${l} is missing`);
  }
});

test("(b) kn, bn, ta, mr and te replies are in their own script, with only the allowed Latin words", () => {
  for (const [name, line] of replyLines()) checkLine(line, name);
});

test("(c) every language of a reply carries the same numbers as the English", () => {
  for (const [name, line] of replyLines()) {
    for (const l of LANGS)
      assert.deepEqual(numbers(line[l] ?? ""), numbers(line.en), `${name}: ${l}: ${line[l]}`);
  }
});

test("a reply never carries the free text of the sentence into kn, bn, ta, mr or te", () => {
  const f = {
    ...(facts[0] as r.SaveFacts),
    work: "naye brake pad laga diye",
    diagnosis: "ghis gaye",
  };
  for (const line of [
    r.r1(f),
    r.r2(f),
    r.r6("Raju", "naye brake pad", "new", 0),
    r.r7(2, "clutch plate"),
  ])
    for (const l of LANGS) assert.doesNotMatch(line[l] ?? "", /brake|clutch|ghis|laga/);
});

test("the reply for one is not a plural, and money keeps the Indian grouping and Latin digits", () => {
  assert.match(r.r3(1234567).kn ?? "", /₹12,34,567/);
  assert.match(r.r35(1, 400).bn ?? "", /₹400/);
  for (const [, line] of replyLines())
    for (const l of LANGS) assert.doesNotMatch(line[l] ?? "", /[೦-೯০-৯௦-௯०-९౦-౯]/);
});

// ---------------------------------------------------------------- shared strings, display, labels

const lineRecords = (): [string, Line][] =>
  Object.entries(strings).flatMap(([k, v]): [string, Line][] =>
    typeof v !== "object" || v === null
      ? []
      : "hi" in v
        ? [[k, v as Line]]
        : Object.entries(v as Record<string, Line>).map(([k2, l]): [string, Line] => [
            `${k}.${k2}`,
            l,
          ]),
  );

test("shared strings, trades and work types all carry kn, bn, ta, mr and te", () => {
  const lines = [
    ...lineRecords(),
    ...TRADES.map((t): [string, Line] => [`trade ${t.id}`, t.label]),
    ["OTHER_WORK_LABEL", OTHER_WORK_LABEL] as [string, Line],
    ...Object.values(WORK_TYPES).flatMap((list) =>
      list.map((w): [string, Line] => [`work type ${w.id}`, w.label]),
    ),
  ];
  assert.ok(lines.length >= 20);
  for (const [name, line] of lines) checkLine(line, name);
});

test("display labels carry kn, bn, ta, mr and te: dates, months, status, payment, counts", () => {
  const today = "2026-11-28";
  const lines: [string, Line][] = [];
  for (const ymd of ["2026-11-28", "2026-11-27", "2026-11-25", "2026-01-05"]) {
    lines.push(
      [`dateLine ${ymd}`, display.dateLine(ymd)],
      [`shortDate ${ymd}`, display.shortDate(ymd)],
      [`dayHeader ${ymd}`, display.dayHeader(ymd, today)],
    );
  }
  for (const due of ["2026-11-28", "2026-11-29", "2026-12-02", "2026-12-20"])
    lines.push([`dueLine ${due}`, display.dueLine(due, today) as Line]);
  for (const st of STATUSES)
    lines.push([`STATUS_LINE ${st}`, display.STATUS_LINE[st as JobStatus]]);
  for (const [k, v] of Object.entries(display.PAYMENT_LINE)) lines.push([`PAYMENT_LINE ${k}`, v]);
  for (let m = 1; m <= 12; m++) {
    const ym = `2026-${String(m).padStart(2, "0")}`;
    lines.push(
      [`monthLabel ${ym}`, display.monthLabel(ym)],
      [`monthShort ${ym}`, display.monthShort(ym)],
    );
  }
  lines.push(
    ["rangeLine", display.rangeLine("2026-11-01", "2026-11-28")],
    ["rangeLine across", display.rangeLine("2026-10-20", "2026-11-28")],
    ["jobsLine 1", display.jobsLine(1)],
    ["jobsLine 21", display.jobsLine(21)],
  );
  for (const [name, line] of lines) checkLine(line, name);
});

test("the chat's period labels carry kn, bn, ta, mr and te", () => {
  const today = "2026-11-28";
  const spans: [string, string, boolean][] = [
    ["2026-10-01", "2026-10-31", false],
    ["2026-11-28", "2026-11-28", false],
    ["2026-11-01", "2026-11-28", false],
    ["2026-09-03", "2026-11-28", false],
    ["2026-09-03", "2026-11-28", true],
    ["2026-09-03", "2026-10-28", true],
    ["2025-12-01", "2025-12-31", false],
  ];
  for (const [from, to, cut] of spans) checkLine(label({ from, to }, today, cut), `${from} ${to}`);
});

test("receipts carry kn, bn, ta, mr and te on their labels and reasons, in script", () => {
  const failures: [string, Line][] = [
    ["r10", r.r10()],
    ["r11", r.r11()],
    ["r13", r.r13()],
    ["r14", r.r14()],
    ["r16", r.r16()],
    ["r17", r.r17("Sharma ji", null)],
    ["r18", r.r18()],
    ["r19", r.r19()],
    ["r20", r.r20()],
    ["r21", r.r21()],
    ["r29", r.r29()],
    ["r30", r.r30("x")],
    ["r32", r.r32()],
    ["r33", r.r33()],
    ["r39", r.r39()],
    ["costNone", r.costNone()],
    ["costAnswered", r.costAnswered()],
    ["costWhy", r.costWhy()],
    ["notByVoice", r.notByVoice()],
    ["REPLY_22", r.REPLY_22],
    ["REPLY_23", r.REPLY_23],
  ];
  const mk = (reply: Line, card: SayResponse["card"]): SayResponse => ({
    mode: { speech: "none", nlu: "rules", limited: false },
    transcript: null,
    intent: "x",
    reply,
    card,
    ms: { stt: 0, nlu: 0, total: 0 },
  });
  for (const [name, reply] of failures) {
    const rc = receiptOf(mk(reply, { kind: "error", retry: true, doubt: false }));
    assert.ok(rc, name);
    assert.equal(rc.reason?.text, reply);
    assert.notEqual(rc.next.length, 0, name);
    for (const n of rc.next) {
      checkLine(n.label, `${name} next ${n.action}`, { script: true });
      // a label with no translation falls back to the English text: that is a missing entry
      for (const l of LANGS)
        assert.notEqual(n.label[l], n.label.en, `${name}: "${n.label.en}" has no ${l}`);
      if (n.action === "say") {
        // an example to say stays in the words the parser reads
        for (const l of LANGS) assert.ok((n.hint?.[l] ?? "") !== "", `${name} hint ${l}`);
      }
    }
  }
  const job = {
    id: 7,
    number: 141,
    customer: "Sharma ji",
    vehicle: "Swift",
    customer_hi: "शर्मा जी",
    vehicle_hi: "स्विफ्ट",
    total: 1500,
    paid: 0,
    advance: 0,
    due_amount: 1500,
    payment: "pending",
  };
  const saved = receiptOf(
    mk(r.r1(facts[0] as r.SaveFacts), {
      kind: "saved",
      job,
      is_new: true,
      can_undo: true,
      old_amount: null,
      changes: [
        { field: "amount", value: 1500 },
        { field: "diagnosis", value: "x" },
        { field: "work_done", value: "y" },
        { field: "needs", value: "z" },
        { field: "payment", value: "pending" },
        { field: "status", value: "completed" },
        { field: "due", value: "2026-11-29" },
      ],
    } as unknown as SayResponse["card"]),
    [{} as never],
  );
  assert.ok(saved);
  for (const c of saved.changes) {
    checkLine(c.label, `change ${c.field}`);
    for (const l of LANGS) assert.notEqual(c.label[l], c.label.en, `change ${c.field} has no ${l}`);
  }
  for (const n of saved.next) {
    checkLine(n.label, `saved next ${n.action}`, { script: true });
    for (const l of LANGS)
      assert.notEqual(n.label[l], n.label.en, `saved next "${n.label.en}" has no ${l}`);
  }
  for (const w of saved.warnings) checkLine(w.text, `warning ${w.code}`);
  for (const x of [...saved.created, ...saved.updated]) checkLine(x.label, "created");
});

test("the several-task cost read-back has kn, bn, ta, mr and te, in profit, loss and no-bill forms", () => {
  const costs = [
    { description: "MCB", amount: 500 },
    { description: "AC", amount: 1000 },
  ];
  for (const total of [2000, 1000, null]) checkLine(tasksRead(costs, total), `tasksRead ${total}`);
});
