import assert from "node:assert/strict";
import { test } from "node:test";
import type { InsightQuery } from "@kaamkosh/shared/types";
import * as replies from "../say/replyAsk.ts";
import { type AskCtx, checkQuery, checkRead, label, resolvePeriod, strayNumber } from "./ask.ts";
import { hasMeasure, readByRules } from "./askRules.ts";

const TODAY = "2026-11-28"; // a Saturday
const CTX: AskCtx = {
  today: TODAY,
  role: "manager",
  trade: "vehicle",
  customers: [{ id: 7, name: "Gupta ji" }],
  technicians: [{ id: 3, name: "Raju" }],
};
const Q: InsightQuery = {
  measures: ["earned"],
  group_by: "none",
  period: { kind: "named", name: "last_month" },
  compare_to: null,
  filter: {},
  limit: null,
};

// kn, bn, ta, mr, te are checked in say/localise.test.ts; these tests compare the two original languages.
const hiEn = (l: { hi: string; en: string }) => ({ hi: l.hi, en: l.en });

test("the no-key rules read the plain forms of Appendix B", () => {
  const rules = {
    trade: "electrician",
    shopKind: "solo" as const,
    customers: [{ ref: "c7", name: "Gupta ji", spoken: "गुप्ता जी" }],
  };
  const read = (t: string) => readByRules(t, rules);
  assert.deepEqual(read("Pichhle mahine kitna kamaya?").query, Q);
  assert.deepEqual(read("पिछले महीने कितना कमाया?").query, Q);
  assert.deepEqual(read("Kis kaam se sabse zyada kamaai hui?").query, {
    ...Q,
    group_by: "work_type",
    period: null,
  });
  assert.deepEqual(read("Is mahine kisne kitne job kiye?").query, {
    ...Q,
    measures: ["jobs"],
    group_by: "technician",
    period: { kind: "named", name: "this_month" },
  });
  assert.deepEqual(read("Har mahine kitna kamaya?").query?.group_by, "month");
  assert.deepEqual(read("Kiska paisa baaki hai?").query, {
    ...Q,
    measures: ["pending"],
    group_by: "customer",
    period: null,
  });
  assert.deepEqual(read("Is mahine saamaan pe kitna laga?").query?.measures, ["spent"]);
  assert.deepEqual(read("October mein kitna bacha?").query?.period, {
    kind: "month",
    month: 10,
    year: null,
  });
  assert.deepEqual(read("Is mahine pichhle mahine se zyada kamaya?").query?.compare_to, {
    kind: "named",
    name: "last_month",
  });
  assert.deepEqual(read("Gupta ji se is saal kitna mila?").query?.filter, { customer_ref: "c7" });
  assert.deepEqual(read("Pankhe ke kitne job kiye?").query?.filter, { work_type: "fan" });
  assert.equal(read("Is mahine ka ausat?").query?.measures[0], "average");
  // a follow-up, advice and a work sentence
  assert.deepEqual(read("Aur usse pehle wale mahine?"), { kind: "other", query: null });
  assert.deepEqual(read("Kal barish hogi?"), { kind: "other", query: null });
  assert.deepEqual(read("Sharma ji ka MCB badla, 450 rupaye liye"), {
    kind: "work_sentence",
    query: null,
  });
  assert.ok(hasMeasure("Pichhle mahine kitna kamaya?"));
  assert.ok(!hasMeasure("Sharma ji ki Swift ka kya hua?"));
});

test("checks: unknown enums, foreign refs, extra fields, bad limits and a technician grouping for solo fail", () => {
  assert.deepEqual(checkQuery(Q, CTX), Q);
  const bad = (q: unknown, ctx = CTX) => assert.equal(checkQuery(q, ctx), null, JSON.stringify(q));
  bad({ ...Q, measures: ["profit"] });
  bad({ ...Q, measures: [] });
  bad({ ...Q, measures: ["earned", "earned"] });
  bad({ ...Q, group_by: "city" });
  bad({ ...Q, shop_id: 2 });
  bad({ ...Q, filter: { customer_ref: "c8" } }); // not this shop's
  bad({ ...Q, filter: { customer_ref: "v7" } });
  bad({ ...Q, filter: { technician_ref: "u3" } }, { ...CTX, role: "solo" });
  bad({ ...Q, filter: { work_type: "fan" } }); // an electrician's type in a vehicle shop
  bad({ ...Q, filter: { sql: "1; DROP TABLE job" } });
  bad({ ...Q, limit: 11 });
  bad({ ...Q, limit: 0 });
  bad({ ...Q, group_by: "technician" }, { ...CTX, role: "solo" });
  bad({ ...Q, period: { kind: "month", month: 13, year: null } });
  bad({ ...Q, period: { kind: "named", name: "next_month" } });
  bad({ ...Q, period: { kind: "range", from: "2026-02-30", to: "2026-03-01" } });
  bad({ ...Q, period: { kind: "named", name: "today", extra: 1 } });
  assert.deepEqual(
    checkQuery(
      {
        ...Q,
        filter: { customer_ref: "c7", work_type: null, technician_ref: null, payment: null },
      },
      CTX,
    ),
    { ...Q, filter: { customer_ref: "c7" } },
  );
  assert.equal(checkRead({ kind: "insight", query: Q, shop_id: 2 }, CTX), null);
  assert.equal(checkRead({ kind: "advice", query: null }, CTX), null);
  assert.deepEqual(checkRead({ kind: "work_sentence", query: null }, CTX), {
    kind: "work_sentence",
    query: null,
  });
});

test("periods resolve in India days; a future range or one over 24 months fails", () => {
  const r = (p: Parameters<typeof resolvePeriod>[0]) => resolvePeriod(p, TODAY);
  assert.deepEqual(r({ kind: "named", name: "this_month" }), { from: "2026-11-01", to: TODAY });
  assert.deepEqual(r({ kind: "named", name: "last_month" }), {
    from: "2026-10-01",
    to: "2026-10-31",
  });
  assert.deepEqual(r({ kind: "named", name: "this_week" }), { from: "2026-11-23", to: TODAY });
  assert.deepEqual(r({ kind: "named", name: "last_week" }), {
    from: "2026-11-16",
    to: "2026-11-22",
  });
  assert.deepEqual(r({ kind: "named", name: "yesterday" }), {
    from: "2026-11-27",
    to: "2026-11-27",
  });
  assert.deepEqual(r({ kind: "month", month: 12, year: null }), {
    from: "2025-12-01",
    to: "2025-12-31",
  });
  assert.deepEqual(r({ kind: "last_n", unit: "months", n: 6 }), { from: "2026-06-01", to: TODAY });
  assert.equal(r({ kind: "range", from: "2026-11-01", to: "2026-11-29" }), null);
  assert.equal(r({ kind: "range", from: "2024-10-01", to: "2026-11-01" }), null);
  assert.equal(r({ kind: "month", month: 12, year: 2026 }), null);
  assert.deepEqual(hiEn(label({ from: "2026-10-01", to: "2026-10-31" }, TODAY)), {
    en: "October",
    hi: "अक्टूबर",
  });
  assert.equal(label({ from: "2026-11-01", to: TODAY }, TODAY).en, "1–28 Nov");
  assert.equal(label({ from: "2026-09-03", to: TODAY }, TODAY, true).en, "From 3 Sep");
});

test("the number check: a stray number fails, the result's numbers and labels pass", () => {
  const p = { from: "2026-10-01", to: "2026-10-31", label_hi: "अक्टूबर", label_en: "October" };
  const result = {
    kind: "figures" as const,
    period: p,
    figures: [{ measure: "earned" as const, value: 16900 }],
    jobs: 26,
  };
  const line = replies.r40(p, 16900, 26, null);
  assert.equal(line.en, "October: billed ₹16,900 across 26 jobs.");
  assert.equal(strayNumber(line, result), null);
  assert.equal(strayNumber({ hi: line.hi, en: `${line.en} ₹500 more.` }, result), "500");
  const nov = { ...p, label_en: "1–28 Nov", label_hi: "1–28 नवंबर" };
  assert.equal(strayNumber(replies.r46jobs(nov, 3), { ...result, period: nov, jobs: 3 }), null);
});

test("no chat template says that something is not so, in either language", () => {
  const p = { from: "a", to: "b", label_hi: "P", label_en: "P" };
  const lines = [
    replies.r40(p, 1, 1, 1),
    replies.r41(p, 1, 1),
    replies.r42(1, 1),
    replies.r43(p, { hi: "T", en: "T" }, 1, 1),
    replies.r44(2, "month"),
    replies.r45("earned", p, 1, p, 2),
    replies.r46jobs(p, 1),
    replies.r46average(p, 1),
    replies.r47(),
    replies.r48(),
    replies.r49(p),
    replies.r50(p, "compare"),
    replies.r50(p, "average"),
    replies.openChatLine(),
  ];
  for (const l of lines)
    for (const s of [l.hi, l.en]) assert.doesNotMatch(s, /is not|isn't|nahi hai|नहीं है/i, s);
  assert.equal(replies.rupees(1234567), "₹12,34,567");
});

test("'sabse zyada paisa kisne diya' asks what each customer paid, and the Jobs mic hands it to the chat", () => {
  const q = readByRules("sabse zyada paisa kisne diya?", {
    trade: "electrician",
    shopKind: "solo",
    customers: [],
  });
  assert.equal(q.kind, "insight");
  assert.deepEqual([q.query?.measures, q.query?.group_by], [["earned"], "customer"]);
  assert.ok(hasMeasure("sabse zyada paisa kisne diya?"));
});

test("'X ka total kitna hua' and 'X ne kitna diya' are money questions about that customer", () => {
  const ctx = {
    today: "2026-11-28",
    role: "solo",
    shopKind: "solo",
    trade: "vehicle",
    customers: [{ ref: "c1", name: "Sharma ji", spoken: null }],
    technicians: [],
  } as unknown as Parameters<typeof readByRules>[1];
  for (const text of ["Sharma ji ka total kitna hua", "Sharma ji ne kitna diya"]) {
    const r = readByRules(text, ctx);
    assert.equal(r.kind, "insight", text);
    assert.equal(r.query?.filter.customer_ref, "c1", text);
  }
});

test("real run 29 Nov: 'kitna kaam hua', 'kitna paisa aaya' and 'ka hisaab' are questions, not 'no answer'", () => {
  const rules = { trade: "electrician", shopKind: "solo" as const, customers: [] };
  const read = (t: string) => readByRules(t, rules);
  assert.deepEqual(read("is hafte kitna kaam hua").query?.measures, ["jobs"]);
  assert.deepEqual(read("is mahine kitna paisa aaya").query?.measures, ["earned"]);
  assert.deepEqual(read("is mahine ka hisaab").query?.measures, ["earned"]);
});

test("'kis technician ne sabse zyada kaam kiya' groups the job count by technician (29 Nov)", () => {
  const rules = { trade: "vehicle", shopKind: "team" as const, customers: [] };
  for (const t of ["kis technician ne sabse zyada kaam kiya", "sabse zyada kaam kisne kiya"]) {
    const q = readByRules(t, rules).query;
    assert.deepEqual([q?.measures, q?.group_by], [["jobs"], "technician"], t);
  }
});
