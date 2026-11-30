import assert from "node:assert/strict";
import { test } from "node:test";
import { check, checkModelOutput } from "./checks.ts";
import { SOLO_CTX } from "./fixtures.ts";
import corpus from "./moneyCorpus.json" with { type: "json" };
import { parse } from "./parser.ts";

// The money-words corpus (docs/engineering/money-words-examples.md): sentence -> bill, received, due, each cost.
type Entry = {
  text: string;
  total: number;
  received: number;
  due: number | null;
  costs: [string, number][];
  bill?: number;
  discount?: number;
};
const CORPUS = corpus as Entry[];
const spent = (e: Entry) => e.costs.reduce((n, [, a]) => n + a, 0);

// A bill lowered by a discount said, and a number taken back with "no no": the rules decline these (the model reads them).
const RULES_DECLINE = [
  "Tiwari ji ke yahan geyser",
  "Pooja ji ki washing",
  "अमित जी",
  "Bhumika ji's fridge",
];

test("the corpus has at least 80 sentences in the three scripts", () => {
  assert.ok(CORPUS.length >= 80);
  assert.ok(CORPUS.some((e) => /[ऀ-ॿ]/.test(e.text)));
});

for (const e of CORPUS)
  test(`rules read: ${e.text.slice(0, 70)}`, {
    skip: RULES_DECLINE.some((p) => e.text.startsWith(p)),
  }, () => {
    const u = parse(e.text, SOLO_CTX);
    const f = u.fields;
    assert.deepEqual(
      [
        f.amount,
        u.paid_now ?? (f.payment === "received" ? f.amount : 0),
        f.parts_cost,
        u.cost_items?.length ?? 0,
      ],
      [e.total, e.received, spent(e), e.costs.length > 1 ? e.costs.length : 0],
    );
  });

for (const e of CORPUS)
  test(`model reading is kept: ${e.text.slice(0, 70)}`, () => {
    const money = {
      charged_total: e.bill ?? e.total,
      received_now: e.received > 0 ? e.received : null,
      due: e.due !== null && e.received > 0 && e.due > 0 ? e.due : null,
      discount: e.discount ?? null,
      costs: e.costs.map(([what, amount]) => ({ what, amount })),
      charges: [],
    };
    const raw = {
      intent: "update_job",
      target: {
        named: true,
        job_number: null,
        ref: null,
        alternatives: [],
        customer_said: "Sharma ji",
        place_said: null,
        vehicle_said: null,
        plate_last4: null,
      },
      fields: {
        complaint: null,
        diagnosis: null,
        work_done: null,
        parts: [],
        needs: null,
        amount: null,
        amount_kind: null,
        parts_cost: null,
        payment: null,
        status: null,
        due: null,
        assignee_said: null,
      },
      money,
      correct: null,
      count_type: null,
    };
    const u = checkModelOutput(raw, e.text, SOLO_CTX);
    assert.ok(u);
    const r = check(u, e.text, SOLO_CTX);
    assert.ok("u" in r);
    assert.deepEqual(
      [
        r.u.fields.amount,
        r.u.paid_now ?? 0,
        r.u.fields.parts_cost,
        r.u.cost_items?.length ?? 0,
        r.notes,
      ],
      [e.total, e.received, spent(e), e.costs.length > 1 ? e.costs.length : 0, []],
    );
  });
