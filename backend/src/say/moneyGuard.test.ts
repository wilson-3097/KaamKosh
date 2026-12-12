// The money guard: Job 43 ("TV ke 200, pankhe ke 400, unse 1000 liye", saved as a bill of 200 paid in full) through
// the whole app, and the model's reading of it, which the rules' reading used to replace.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { check, checkModelOutput } from "./checks.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { SOLO_CTX } from "./fixtures.ts";
import { askOutcome, moneySaid } from "./moneyGuard.ts";
import { moneyWords } from "./moneyWords.ts";
import { parse } from "./parser.ts";
import { placed, withRulesFill } from "./reconcile.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const; // solo
const JOB_43 = [
  "Fixed the TV and fixed the fan at Sharma ji's place. TV 200, fan 400, and I took 1000 from them",
  "शर्मा जी के घर टीवी और पंखा ठीक किया। TV के 200, पंखे के 400 और मैंने उनसे 1000 लिए",
  "Sharma ji ke ghar TV aur pankha theek kiya, TV ke 200, pankhe ke 400 aur maine unse 1000 liye",
];

async function total(kit: Kit, token: string, said: SayResponse): Promise<JobDetail> {
  assert.equal(said.card?.kind, "saved", JSON.stringify(said.reply));
  const id = said.card?.kind === "saved" ? said.card.job.id : 0;
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${id}`,
    headers: { authorization: `Bearer ${token}` },
  });
  return r.json() as JobDetail;
}

test("Job 43: item amounts with no cost or charge word and 1000 taken are asked about; nothing is saved", async () => {
  for (const text of JOB_43) {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const jobs = async () => (await kit.db.query("SELECT 1 FROM job_update")).length;
    const before = await jobs();
    const said = await kit.say(t, { text });
    assert.equal(said.card?.kind, "question", text);
    assert.equal(await jobs(), before, "nothing saved while it asks");
    assert.match(said.reply?.en ?? "", /₹200, ₹400, ₹1,000/);
    const choices = said.card?.kind === "question" ? said.card.choices : [];
    assert.equal(choices.length, 2, text);
    // the two readings, with their sums: the 600 as your parts cost (bill 1000, profit 400), or as the bill's lines
    assert.match(
      choices[0]?.title ?? "",
      /Bill ₹1,000 · received in full · your cost .* = ₹600 · profit ₹400/,
    );
    assert.match(choices[1]?.title ?? "", /Bill .*₹200 \+ .*₹400 = ₹600 · received in full/);
    // a tap saves exactly what the choice showed
    const tapped = await kit.say(t, { text: choices[0]?.text ?? "", source: "choice" });
    const d = await total(kit, t, tapped);
    assert.deepEqual(
      [d.job.total, d.job.paid, d.job.cost, d.job.profit],
      [1000, 1000, 600, 400],
      text,
    );
  }
});

test("the owner's parts-cost sentence: TV 100 + router 200 your cost, 400 taken, profit 100", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const said = await kit.say(t, {
    text: "Okay, I went to Sharma ji's house. I fixed his TV and his router. The TV cost 100, the router cost 200, and I took 400.",
  });
  const d = await total(kit, t, said);
  assert.deepEqual([d.job.total, d.job.paid, d.job.cost, d.job.profit], [400, 400, 300, 100]);
  assert.match(
    said.reply?.en ?? "",
    /TV ₹100, router ₹200, ₹300 in all\. Charged ₹400, profit ₹100/,
  );
});

test("model path: a model's right reading of Job 43 is no longer replaced by the rules' wrong one", () => {
  const raw = JOB_43[1] as string;
  const plain = moneyWords(devaEnglish(raw));
  const rules = parse(plain, SOLO_CTX);
  // three amounts said, the rules placed one: not placed (it was "placed" below four amounts before)
  assert.equal(placed(rules, plain), false);
  const answer = (money: Record<string, unknown>) => ({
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
      work_done: "TV और पंखा ठीक किया",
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
    money: {
      charged_total: null,
      received_now: null,
      due: null,
      discount: null,
      costs: [],
      charges: [],
      ...money,
    },
    correct: null,
    count_type: null,
  });
  for (const money of [
    {
      charges: [
        { what: "TV", amount: 200 },
        { what: "पंखा", amount: 400 },
      ],
      received_now: 1000,
    },
    {
      costs: [
        { what: "TV", amount: 200 },
        { what: "पंखा", amount: 400 },
      ],
      charged_total: 1000,
      received_now: 1000,
    },
  ]) {
    const m = checkModelOutput(answer(money), raw, SOLO_CTX);
    assert.ok(m);
    const u = withRulesFill(m, rules, plain);
    assert.ok(u);
    const c = check(u, plain, SOLO_CTX);
    assert.ok("u" in c);
    // whichever way the model read it, the sentence is asked about, never saved as 200 received
    assert.equal(c.u.fields.amount, null);
    assert.ok((c.u.money_ask?.length ?? 0) > 0);
  }
});

test("amounts that are not money: plates, phones, counts, times, model numbers", () => {
  const values = (t: string) =>
    moneySaid(moneyWords(t))
      .filter((s) => !s.retracted)
      .map((s) => s.value);
  assert.deepEqual(values("Patel ji ki Activa KA 05 1234 service ki, 650 liye"), [650]);
  assert.deepEqual(values("Sharma ji ki Swift DL 4521 ka brake pad badla 800"), [800]);
  assert.deepEqual(values("Patel ji, phone number 9876543210, fan repair 350 liye"), [350]);
  assert.deepEqual(
    values("Pandey ji, 10 baje gaya, 2 ghante laga, fan theek kiya 400 liye"),
    [400],
  );
  assert.deepEqual(values("Gupta ji Redmi 5x 150 liye"), [150]);
  assert.deepEqual(values("Rao ji ka AC 2500 ka bill, 3000 mile"), [2500, 3000]);
  // a number taken back is no money; the one said after it is
  assert.deepEqual(values("Verma ji cooler theek kiya, 200 liye, nahi nahi 250 liye"), [250]);
  assert.deepEqual(values("Nair ji switch board, 900 இல்ல 1000 வாங்கினேன்"), [1000]);
});

test("askOutcome with one reading asks Is this right? and marks the card as a money check", () => {
  const reading = {
    lines: [],
    costs: [
      { description: "TV", amount: 200 },
      { description: "fan", amount: 300 },
    ],
    bill: 1000,
    received: 700,
    text: "bill 1000, received 700, parts 500",
    title: {
      en: "Bill ₹1,000 · received ₹700 · parts ₹500",
      hi: "बिल ₹1,000 · मिले ₹700 · पुर्ज़े ₹500",
      kn: "ಬಿಲ್ ₹1,000",
      bn: "বিল ₹1,000",
      ta: "பில் ₹1,000",
    },
  };
  const out = askOutcome([reading], "TV 200, fan 300, 1000 lene hain, 700 mil gaye", null);
  assert.equal(out.card.about, "money");
  assert.equal(out.card.choices.length, 1);
  for (const l of ["en", "hi", "kn", "bn", "ta"] as const) {
    const said = out.reply[l] ?? "";
    assert.ok(!/Which is right|कौन सा सही/.test(said), said);
    assert.ok(said.includes(reading.title[l]), said);
  }
});
