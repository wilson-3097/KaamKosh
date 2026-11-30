import assert from "node:assert/strict";
import { test } from "node:test";
import { check, checkModelOutput } from "./checks.ts";
import { SOLO_CTX } from "./fixtures.ts";
import { INSTRUCTIONS, UNDERSTOOD_SCHEMA } from "./model.ts";

type Row = { what: string; amount: number };
type Money = {
  charged_total?: number;
  received_now?: number;
  due?: number;
  discount?: number;
  costs?: Row[];
  charges?: Row[];
};

/** What a model answers for a sentence: the fixed shape with only `money` filled (the work text is the sentence). */
function answer(text: string, money: Money | null) {
  return {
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
      work_done: text,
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
    ...(money && {
      money: {
        charged_total: null,
        received_now: null,
        due: null,
        discount: null,
        costs: [],
        charges: [],
        ...money,
      },
    }),
    correct: null,
    count_type: null,
  };
}

function saved(text: string, money: Money | null) {
  const u = checkModelOutput(answer(text, money), text, SOLO_CTX);
  assert.ok(u, "the shape is accepted");
  const r = check(u, text, SOLO_CTX);
  assert.ok("u" in r, "something to save");
  return r;
}

const costs = (...p: [string, number][]) => p.map(([what, amount]) => ({ what, amount }));

const CASES: { name: string; text: string; money: Money; want: Record<string, unknown> }[] = [
  {
    name: "the owner's English sentence: three costs, charged 3,000, received 2,500",
    text: "Sharma ji, I fixed her brake, which cost me 200. I fixed her brake pad, which cost me 300. I fixed her tires, which cost me 400. I charged 3,000, and I have only received 2,500.",
    money: {
      charged_total: 3000,
      received_now: 2500,
      costs: costs(["brake", 200], ["brake pad", 300], ["tires", 400]),
    },
    want: { amount: 3000, paid_now: 2500, parts_cost: 900, n: 3, notes: [] },
  },
  {
    name: "Hinglish: four costs, 2500 lunga, 1000 advance mila",
    text: "Sharma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, 1000 advance mila",
    money: {
      charged_total: 2500,
      received_now: 1000,
      costs: costs(["fan", 400], ["mixer", 250], ["switch", 60], ["geyser", 900]),
    },
    want: { amount: 2500, paid_now: 1000, parts_cost: 1610, n: 4, notes: [] },
  },
  {
    name: "Hindi script: costs, total 2000, 1500 mil gaye",
    text: "शर्मा जी का टीवी ठीक किया जिसके 500 लगे, पंखा ठीक किया जिसके 200 लगे, कूलर ठीक किया जिसके 300 लगे, टोटल 2000 लेने थे जिसमें से 1500 मिल गए",
    money: {
      charged_total: 2000,
      received_now: 1500,
      costs: costs(["टीवी", 500], ["पंखा", 200], ["कूलर", 300]),
    },
    want: { amount: 2000, paid_now: 1500, parts_cost: 1000, n: 3, notes: [] },
  },
  {
    name: "a self-correction keeps the corrected cost",
    text: "Sharma ji ka AC theek kiya, gas 800 lagi, nahi nahi gas 900 lagi, filter 150, bill 2500, 2000 mile, 500 baaki",
    money: {
      charged_total: 2500,
      received_now: 2000,
      due: 500,
      costs: costs(["gas", 900], ["filter", 150]),
    },
    want: { amount: 2500, paid_now: 2000, parts_cost: 1050, n: 2, notes: [] },
  },
  {
    name: "bill and due said, received worked out",
    text: "Sharma ji ko bill diya 3000 ka, 500 baaki, parts mein 900 laga, 200 aur 300 extra nahi",
    money: { charged_total: 3000, due: 500, costs: costs(["parts", 900]) },
    want: { amount: 3000, paid_now: 2500, parts_cost: 900, n: 0, notes: [] },
  },
  {
    name: "a bill paid in full is received_now equal to the bill",
    text: "Sharma ji ka mixer theek kiya, jar 350 ka laga, motor 900 ka laga, 2000 liye, poora mil gaya",
    money: { charged_total: 2000, received_now: 2000, costs: costs(["jar", 350], ["motor", 900]) },
    want: { amount: 2000, paid_now: 2000, parts_cost: 1250, n: 2, notes: [] },
  },
  {
    name: "a bill less a discount, both said",
    text: "Sharma ji ke geyser ka element 650 ka laga, thermostat 300 ka laga, bill 2200 banta tha par 200 kam kiye, 2000 le liye",
    money: {
      charged_total: 2200,
      discount: 200,
      received_now: 2000,
      costs: costs(["element", 650], ["thermostat", 300]),
    },
    want: { amount: 2000, paid_now: 2000, parts_cost: 950, n: 2, notes: [] },
  },
];

for (const c of CASES)
  test(`model money: ${c.name}`, () => {
    const r = saved(c.text, c.money);
    const f = r.u.fields;
    const got: Record<string, unknown> = {
      amount: f.amount,
      paid_now: r.u.paid_now,
      parts_cost: f.parts_cost,
      n: r.u.cost_items?.length ?? 0,
      notes: r.notes,
    };
    if ("payment" in c.want) got.payment = f.payment;
    assert.deepEqual(got, c.want);
    assert.notEqual(r.u.fields.amount, null);
  });

test("model money: a payment on an owed job (received_now alone) is a received amount", () => {
  const r = saved("Sharma ji ne 300 aur de diye", { received_now: 300 });
  assert.deepEqual([r.u.fields.amount, r.u.fields.payment, r.notes], [300, "received", []]);
});

test("model money: a number nobody said is not kept, and the reply asks again", () => {
  const text = "Sharma ji ke fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, 2500 lunga";
  const r = saved(text, { charged_total: 2900, costs: costs(["fan", 400]) });
  assert.equal(r.u.fields.amount, 2500);
});

test("model money: received above the bill is dropped, never saved", () => {
  const text = "Sharma ji ke fan ke 400 lage, mixer ke 250 lage, bill 2000, 2500 mile";
  const r = saved(text, {
    charged_total: 2000,
    received_now: 2500,
    costs: costs(["fan", 400], ["mixer", 250]),
  });
  assert.equal(r.u.paid_now, undefined);
});

test("model money: an old answer without `money` still reads, and a malformed one is refused", () => {
  const text = "Sharma ji, 350 rupaye liye";
  assert.ok(checkModelOutput(answer(text, null), text, SOLO_CTX));
  const bad = answer(text, { charged_total: 350 }) as { money: Record<string, unknown> };
  bad.money.costs = [{ what: "x" }];
  assert.equal(checkModelOutput(bad, text, SOLO_CTX), null);
});

test("the schema asks for money, strictly, and the prompt carries the owner's words", () => {
  const props = UNDERSTOOD_SCHEMA.properties as Record<string, { required?: string[] }>;
  assert.deepEqual(props.money?.required, [
    "charged_total",
    "received_now",
    "due",
    "discount",
    "costs",
    "charges",
  ]);
  for (const w of [
    "lunga",
    "dena hai",
    "baaki",
    "ne <n> de diye",
    "naya job",
    "<customer> ki <vehicle>",
  ])
    assert.ok(INSTRUCTIONS.includes(w), w);
});
