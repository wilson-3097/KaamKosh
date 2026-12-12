// The plausibility guard: an amount that looks wrong is asked about before it is saved (amountSense.ts).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";
import { amountSense, SENSE_HUGE_BILL, SENSE_TINY_BILL, senseOutcome } from "./amountSense.ts";

after(closeTestDb);
const IMRAN = ["9000000001", "111111"] as const;
const LANGS = ["en", "hi", "kn", "bn", "ta"] as const;

test("amountSense: the severe kinds ask, with the figures in all five languages", () => {
  const high = amountSense({ bill: 100000, cost: 300 });
  assert.equal(high?.kind, "bill_high");
  assert.equal(high?.severity, "ask");
  assert.equal(high?.line.en, "Parts ₹300 but bill ₹1,00,000: is that right?");
  assert.equal(amountSense({ bill: 100, cost: 1000 })?.kind, "bill_low");
  assert.equal(amountSense({ bill: 200, cost: 2000 })?.kind, "bill_low");
  assert.equal(amountSense({ bill: SENSE_HUGE_BILL, cost: null })?.kind, "bill_huge");
  assert.equal(amountSense({ bill: SENSE_TINY_BILL - 1, cost: null })?.kind, "bill_tiny");
  for (const s of [
    high,
    amountSense({ bill: 100, cost: 1000 }),
    amountSense({ bill: 5, cost: null }),
  ])
    for (const l of LANGS) assert.ok(s?.line[l]?.length, `${s?.kind} ${l}`);
  assert.match(amountSense({ bill: 100, cost: 1000 })?.line.en ?? "", /₹1,000.*₹100/);
});

test("amountSense: normal jobs and payments are never flagged", () => {
  for (const [bill, cost] of [
    [800, null], // fan fitting
    [20000, 15000], // inverter with parts
    [3000, 500], // labour-heavy, 6x: only a soft line after the save
    [500, 400],
    [300, 500], // a small loss shows as a loss
    [99999, null],
    [1200, 0],
  ] as const)
    assert.equal(amountSense({ bill, cost }), null, `${bill}/${cost}`);
  // a payment (not a charge) of any size is not a tiny bill; money received is guardMoney's, never here
  assert.equal(amountSense({ bill: 10, cost: null, charge: false }), null);
  assert.equal(amountSense({ bill: 2000, cost: null, received: 3000 }), null);
  assert.equal(amountSense({ bill: null, cost: 500 }), null);
});

test("amountSense: the shop's usual is a mild warning, never an ask", () => {
  const far = amountSense({ bill: 3000, cost: null, usual: { total: 3000, usual: 500 } });
  assert.equal(far?.kind, "off_usual");
  assert.equal(far?.severity, "warn");
  assert.equal(amountSense({ bill: 1200, cost: null, usual: { total: 1200, usual: 1000 } }), null);
});

const ASKS: [string, string][] = [
  ["en", "Sharma ji ka fan theek kiya, parts 300, bill 100000"],
  ["hl", "Sharma ji ka fan theek kiya, parts 300 lage, 100000 liye"],
  ["hi", "शर्मा जी का पंखा ठीक किया, पार्ट्स 300 लगे, 100000 लिए"],
  ["en", "Sharma ji's fan fixed, cost 1000, bill 100"],
  ["hl", "Sharma ji ka fan theek kiya, parts 1000 lage, 100 liye"],
  ["hi", "शर्मा जी का पंखा ठीक किया, पार्ट्स 1000 लगे, 100 लिए"],
  ["en", "Sharma ji's fan fixed, cost 2000, charged 200"],
  ["hi", "शर्मा जी का पंखा ठीक किया, खर्चा 2000, चार्ज 200"],
  ["en", "Sharma ji's fan fixed, bill 150000"],
];
const FINE = [
  "Sharma ji ka fan fitting 800",
  "Sharma ji ka inverter 20000 with parts 15000",
  "Sharma ji ka fan theek kiya, parts 500 lage, 3000 liye",
  "Sharma ji ka AC service 2500",
];
const jobs = async (kit: Awaited<ReturnType<typeof makeKit>>) =>
  Number((await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n);

for (const [lang, text] of ASKS)
  test(`asks before saving (${lang}): ${text}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const base = await jobs(kit);
    const said = await kit.say(t, { text });
    assert.equal(said.card?.kind, "question", said.reply?.en);
    assert.equal(said.card?.kind === "question" ? said.card.about : "", "money");
    assert.match(said.reply?.en ?? "", /is that right\?/);
    assert.equal(await jobs(kit), base, "nothing saved while it asks");
    // hands-free: a held sentence that asks is a question, not a held save
    const held = await kit.say(t, { text, hold: "true" });
    assert.equal(held.card?.kind, "question");
    assert.equal(held.held, undefined);
    assert.equal(await jobs(kit), base);
  });

for (const text of FINE)
  test(`no ask: ${text}`, async () => {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const said = await kit.say(t, { text });
    assert.equal(said.card?.kind, "saved", said.reply?.en);
  });

test("Yes saves exactly that sentence once and never asks again; No saves nothing", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const base = await jobs(kit);
  const said = await kit.say(t, { text: "Sharma ji ka fan theek kiya, parts 300, bill 100000" });
  assert.equal(said.card?.kind, "question");
  const choices = said.card?.kind === "question" ? said.card.choices : [];
  assert.equal(choices.length, 1);
  // No: the card is closed by the app, nothing was sent, nothing is saved
  assert.equal(await jobs(kit), base);
  const yes: SayResponse = await kit.say(t, { text: choices[0]?.text ?? "", source: "choice" });
  assert.equal(yes.card?.kind, "saved", yes.reply?.en);
  const total = yes.card?.kind === "saved" ? yes.card.job.total : 0;
  assert.equal(total, 100000);
  assert.deepEqual(
    yes.receipt?.warnings.filter((w) => w.code === "money_check"),
    [],
    "no second check after the yes",
  );
  const rows = await jobs(kit);
  assert.ok(rows > base);
  // a held yes saves too (not another ask)
  const again = await kit.say(t, { text: choices[0]?.text ?? "", source: "choice", hold: "true" });
  assert.notEqual(again.card?.kind, "question");
});

test("a correction to a plausible figure saves; one that makes the bill absurd asks", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const first = await kit.say(t, {
    text: "Sharma ji ka fan theek kiya, parts 500 lage, 1000 liye",
  });
  const id = first.card?.kind === "saved" ? first.card.job.id : 0;
  const onPage = (text: string) => kit.say(t, { screen: "job", job_id: String(id), text });
  const ok = await onPage("nahi, barah sau");
  assert.equal(ok.card?.kind, "saved", ok.reply?.en);
  const bad = await onPage("nahi, 100000");
  assert.equal(bad.card?.kind, "question", bad.reply?.en);
  const total = async () =>
    Number(
      (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [id]))[0]
        ?.total,
    );
  assert.equal(await total(), 1200, "unchanged until Yes");
});

test("senseOutcome: one choice, about money, the sentence kept as it was said", () => {
  const s = amountSense({ bill: 100, cost: 1000 });
  assert.ok(s);
  const out = senseOutcome(s, "cost 1000 bill 100", 7);
  assert.equal(out.card.about, "money");
  assert.equal(out.card.choices.length, 1);
  assert.equal(out.card.choices[0]?.text, "cost 1000 bill 100");
  assert.equal(out.card.choices[0]?.job_id, 7);
});

const kindOf = (r: SayResponse) => r.card?.kind;
const jobIdOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job.id : 0);

test("thresholds: ordinary labour margins never ask; real slips still do", async () => {
  assert.equal(amountSense({ bill: 8000, cost: 300 }), null);
  assert.equal(amountSense({ bill: 1500, cost: 300 }), null);
  assert.equal(amountSense({ bill: 2700, cost: 300 }), null);
  assert.equal(amountSense({ bill: 20000, cost: 15000 }), null);
  assert.equal(amountSense({ bill: 150000, cost: null })?.kind, "bill_huge");
  // a payment is never a huge or a tiny bill
  assert.equal(amountSense({ bill: 150000, cost: null, charge: false }), null);
  assert.equal(amountSense({ bill: 5, cost: null, charge: false }), null);
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const a = await kit.say(t, { text: "Sharma ji ki wiring ki, parts 300, bill 8000" });
  assert.equal(kindOf(a), "saved", a.reply?.en);
  const b = await kit.say(t, { text: "Mehta ji ka fan theek kiya, parts 300 lage, 1500 liye" });
  assert.equal(kindOf(b), "saved");
  assert.deepEqual(
    b.receipt?.warnings.filter((w) => w.code === "money_check"),
    [],
  );
});

test("a bill that clashes with the SAVED cost asks, on the job's page and off it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const first = await kit.say(t, {
    text: "Pillai ji ka AC theek kiya, parts 2000 lage, 3000 liye",
  });
  const id = jobIdOf(first);
  assert.ok(id);
  for (const text of ["bill 200 hai", "200 ka bill", "total 200"]) {
    const r = await kit.say(t, { screen: "job", job_id: String(id), text });
    assert.equal(kindOf(r), "question", `${text}: ${r.reply?.en}`);
  }
  const off = await kit.say(t, { text: "Pillai ji ka bill 200" });
  assert.equal(kindOf(off), "question", off.reply?.en);
  const total = Number(
    (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [id]))[0]?.total,
  );
  assert.equal(total, 3000, "nothing saved while it asks");
  // a payment on a job with a bigger total never asks
  const pay = await kit.say(t, { screen: "job", job_id: String(id), text: "200 mile" });
  assert.notEqual(kindOf(pay), "question", pay.reply?.en);
});

test("a correction inside the hands-free cancel window asks like any other", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const first = await kit.say(t, { text: "Das ji ka fan theek kiya, parts 500 lage, 1000 liye" });
  const id = jobIdOf(first);
  const r = await kit.say(t, {
    screen: "job",
    job_id: String(id),
    text: "nahi, 100000",
    in_cancel_window: "true",
  });
  assert.equal(kindOf(r), "question", r.reply?.en);
});

test("a spoken yes answers the question card once; a spoken no saves nothing", async () => {
  const text = "Iyer ji ka fan theek kiya, parts 300, bill 100000";
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const q = await kit.say(t, { text, hold: "true" });
  assert.equal(kindOf(q), "question");
  assert.ok(q.card?.kind === "question" && q.card.expires_at, "the card says when it times out");
  const yes = await kit.say(t, { text: "haan ji", hold: "true" });
  assert.equal(kindOf(yes), "saved", yes.reply?.en);
  assert.equal(yes.card?.kind === "saved" ? yes.card.job.total : 0, 100000);
  // a spoken no on a second question saves nothing
  const text2 = "Nair ji ka fan theek kiya, parts 300, bill 100000";
  assert.equal(kindOf(await kit.say(t, { text: text2, hold: "true" })), "question");
  const mid = await jobs(kit);
  const no = await kit.say(t, { text: "nahi", hold: "true" });
  assert.notEqual(kindOf(no), "saved");
  assert.equal(await jobs(kit), mid, "no saves nothing");
});

test("a lone small amount said with liye is a charge and asks; a payment on a bill does not", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const r = await kit.say(t, { text: "Sharma ji ka fuse badla, 10 rupaye liye" });
  assert.equal(kindOf(r), "question", r.reply?.en);
  const big = await kit.say(t, { text: "Verma ji ka AC service 5000" });
  const pay = await kit.say(t, {
    screen: "job",
    job_id: String(jobIdOf(big)),
    text: "10 rupaye mile",
  });
  assert.equal(kindOf(pay), "saved", pay.reply?.en);
});

test("only the Yes on the money card drops the soft line; another tap keeps it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const tapped = await kit.say(t, {
    source: "choice",
    text: "Nair ji ka fan theek kiya, parts 600 lage, 6000 liye",
  });
  assert.equal(kindOf(tapped), "saved", tapped.reply?.en);
  assert.equal(tapped.receipt?.warnings.filter((w) => w.code === "money_check").length, 1);
});

test("off the page, a bill far from another customer's saved cost asks; a payment of the whole bill does not", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  await kit.say(t, { text: "Nair ji ka AC theek kiya, parts 300 lage, 600 liye" });
  const r = await kit.say(t, { text: "Nair ji ka bill 50000" });
  assert.equal(kindOf(r), "question", r.reply?.en);
  const big = await kit.say(t, { text: "Joshi ji ka AC service, parts 1000, bill 150000" });
  assert.equal(kindOf(big), "question"); // asked: the slip is unproven
  const yes = await kit.say(t, {
    text: "Joshi ji ka AC service, parts 1000, bill 150000",
    source: "choice",
  });
  const id = jobIdOf(yes);
  assert.ok(id);
  const pay = await kit.say(t, {
    screen: "job",
    job_id: String(id),
    text: "Joshi ji ne 150000 de diye",
  });
  assert.notEqual(kindOf(pay), "question", pay.reply?.en);
});
