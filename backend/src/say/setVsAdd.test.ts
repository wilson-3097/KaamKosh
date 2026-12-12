// On an open job page a figure said with the bill's word, or with a verb of setting, SETS the bill; only "aur", "add",
// "bhi", "extra", "more" add. A payment never changes the bill and a bare number is asked about, never guessed.
// kn, bn, ta: draft, needs native review.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const JOB_A = ["bill 3000 pending", "1500 mile", "parts cost 1000"];
const JOB_B = ["wiring ki 1000 pending", "fan badla 2000 pending", "parts cost 1000", "1500 mile"];

async function rig(setup: string[], model = false) {
  const kit = await makeKit({ env: model ? { LLM_API_KEY: "l" } : {} });
  let live = false;
  let reply: object | null = null;
  if (model)
    kit.respond(() =>
      Response.json({
        choices: [{ message: { content: live && reply ? JSON.stringify(reply) : "{}" } }],
      }),
    );
  const token = await kit.login("9000000002", "222222");
  const r = await kit.say(token, { text: "Vilsan ji ka naya job, fan kharab" });
  const id = r.card?.kind === "saved" ? r.card.job.id : 0;
  assert.ok(id > 0);
  const say = (text: string, source?: string) =>
    kit.say(token, {
      screen: "job",
      job_id: String(id),
      text,
      lang: "hi",
      ...(source && { source }),
    });
  for (const t of setup) assert.equal((await say(t)).card?.kind, "saved", t);
  const figs = async () => {
    const j = (
      await kit.db.query<{ total: number; paid: number }>(
        "SELECT total, paid FROM job WHERE id = $1",
        [id],
      )
    )[0];
    const c = (
      await kit.db.query<{ n: number }>(
        "SELECT coalesce(sum(amount), 0)::int AS n FROM job_update WHERE job_id = $1 AND deleted_at IS NULL AND amount_kind = 'cost'",
        [id],
      )
    )[0];
    return `${j?.total}/${j?.paid}/${c?.n}`;
  };
  const junk = async () =>
    (
      await kit.db.query<{ work_done: string | null }>(
        "SELECT work_done FROM job_update WHERE job_id = $1 AND deleted_at IS NULL AND work_done IS NOT NULL",
        [id],
      )
    ).map((x) => x.work_done);
  return {
    kit,
    id,
    say,
    figs,
    junk,
    arm: (m: object) => {
      live = true;
      reply = m;
    },
  };
}

const SET_A = [
  "amount 2000",
  "अमाउंट 2000",
  "amount 2000 hai",
  "amount 2000 kar do",
  "bill 2000 kar do",
  "बिल 2000 कर दो",
  "अमाउंट 2000 कर दो",
  "रकम 2000 कर दो",
  "amount 2000 rakho",
  "amount 2000 likho",
  "amount 2000 karo",
  "bill ko 2000 kar do",
  "total 2000 hai",
  "bill 2000",
  "2000 kar do",
  "make it 2000",
  "amount should be 2000",
  "2000 hona chahiye",
  "bill 2000 hona chahiye",
  "change the amount to 2000",
  "update amount 2000",
  "update amount to 2000",
  "set the bill to 2000",
  "amount update karo 2000",
  "amount badal ke 2000",
  "amount badal do 2000",
];
for (const said of SET_A)
  test(`Job A: "${said}" sets the bill to 2000, payment and cost stay, no junk line`, async () => {
    const r = await rig(JOB_A);
    const before = await r.junk();
    const out = await r.say(said);
    assert.equal(out.card?.kind, "saved", said);
    // paid 1500 is under 2000: no question, the bill is 2000
    assert.equal(await r.figs(), "2000/1500/1000", said);
    assert.deepEqual(await r.junk(), before, said);
  });

for (const said of ["amount 2000", "2000 kar do", "bill 2000 kar do", "change the amount to 2000"])
  test(`Job B: "${said}" sets the whole bill to 2000`, async () => {
    const r = await rig(JOB_B);
    assert.equal((await r.say(said)).card?.kind, "saved");
    assert.equal(await r.figs(), "2000/1500/1000");
  });

test('Job B: a named "bill 2000 kar do" sets the whole bill, not the newest line', async () => {
  const r = await rig(JOB_B);
  assert.equal((await r.say("Vilsan ji ka bill 2000 kar do")).card?.kind, "saved");
  assert.equal(await r.figs(), "2000/1500/1000");
});

for (const said of [
  "2000 aur lagao",
  "2000 aur",
  "add 2000",
  "2000 bhi",
  "2000 extra",
  "2000 upar se",
])
  test(`Job A: "${said}" adds 2000`, async () => {
    const r = await rig(JOB_A);
    assert.equal((await r.say(said)).card?.kind, "saved");
    // the added 2000 has no pending cue, so it is received too (default paid, 12 Dec 2026)
    assert.equal(await r.figs(), "5000/3500/1000");
  });

for (const said of [
  "500 aur",
  "add 500",
  "500 bhi",
  "500 extra",
  "500 upar se",
  "wiring bhi ki 500",
  "ek aur kaam kiya 500",
])
  test(`Job A: "${said}" adds 500 and saves no bare "add" as work`, async () => {
    const r = await rig(JOB_A);
    assert.equal((await r.say(said)).card?.kind, "saved");
    assert.equal(await r.figs(), "3500/2000/1000"); // the added 500 is received too (default paid)
    assert.ok(!(await r.junk()).some((w) => /^(add|aur|bhi|extra)$/i.test((w ?? "").trim())));
  });

for (const said of ["2000 mile", "paid 2000"])
  test(`Job A: "${said}" adds a payment, never changes the bill`, async () => {
    const r = await rig(JOB_A);
    await r.say(said);
    const [total] = (await r.figs()).split("/");
    assert.equal(total, "3000");
  });

for (const said of [
  "cost 800",
  "cost 800 kar do",
  "kharcha 800 kar do",
  "parts 800 hai",
  "पार्ट्स 800 है",
])
  test(`Job A: "${said}" sets the parts cost to 800`, async () => {
    const r = await rig(JOB_A);
    assert.equal((await r.say(said)).card?.kind, "saved", said);
    assert.equal(await r.figs(), "3000/1500/800", said);
  });

test("a bare number asks: set the bill or add more; each tap saves once", async () => {
  for (const [pick, want] of [
    [0, "2000/1500/1000"],
    [1, "5000/3500/1000"],
  ] as const) {
    const r = await rig(JOB_A);
    const o = await r.say("2000");
    assert.equal(o.card?.kind, "question");
    assert.equal(o.card?.kind === "question" ? o.card.about : "", "money");
    assert.equal(await r.figs(), "3000/1500/1000");
    const choices = o.card?.kind === "question" ? o.card.choices : [];
    assert.equal(choices.length, 2);
    for (const c of choices)
      for (const l of ["en", "hi", "kn", "bn", "ta"] as const) assert.ok(c.title_t?.[l]);
    const tap = await r.say(choices[pick]?.text ?? "", "choice");
    assert.equal(tap.card?.kind, "saved");
    assert.equal(await r.figs(), want);
  }
});

test("a bill below the money paid asks; Yes saves, No saves nothing", async () => {
  const r = await rig(JOB_A);
  const o = await r.say("bill 1000 kar do");
  assert.equal(o.card?.kind, "question");
  assert.equal(o.card?.kind === "question" ? o.card.about : "", "money");
  assert.match(o.reply?.en ?? "", /Paid ₹1,500 but the bill would be ₹1,000: is that right\?/);
  assert.equal(await r.figs(), "3000/1500/1000");
  const yes = o.card?.kind === "question" ? o.card.choices[0]?.text : "";
  const tap = await r.say(yes ?? "", "choice");
  assert.equal(tap.card?.kind, "saved");
  assert.equal((await r.figs()).split("/")[0], "1000");
});

test("Job B: nahi 2500 after a charge corrects that line and the reply says the new total", async () => {
  const r = await rig(JOB_B);
  assert.equal((await r.say("fan ki jagah light, 2000 ka kaam kiya")).card?.kind, "saved");
  const before = await r.figs();
  assert.equal(before, "5000/3500/1000");
  const o = await r.say("nahi 2500");
  assert.equal(o.card?.kind, "saved");
  assert.equal(await r.figs(), "5500/4000/1000");
  assert.match(o.reply?.en ?? "", /5500|5,500/);
});

test("nahi 2000 right after a payment corrects the payment", async () => {
  const r = await rig(["bill 3000", "parts cost 1000", "1500 mile"]);
  assert.equal((await r.say("nahi 2000")).card?.kind, "saved");
  assert.equal(await r.figs(), "3000/2000/1000");
});

test("nahi 800 right after the parts cost corrects the cost", async () => {
  const r = await rig(JOB_A);
  assert.equal((await r.say("nahi 800")).card?.kind, "saved");
  assert.equal(await r.figs(), "3000/1500/800");
});

test("nahi 1700 with no recent change sets the bill", async () => {
  const r = await rig(JOB_A);
  r.kit.clock.advance(120_000);
  assert.equal((await r.say("nahi 1700")).card?.kind, "saved");
  assert.equal(await r.figs(), "1700/1500/1000");
});

test("a technician's set-figure sentence is not read as a set: the cost and the money received stay", async () => {
  const r = await rig(JOB_A);
  const tech = await r.kit.login("9000000003", "333333");
  for (const text of ["amount 2000", "2000 kar do", "cost 800 kar do"]) {
    r.kit.clock.advance(61_000);
    await r.kit.say(tech, { screen: "job", job_id: String(r.id), text, lang: "hi" });
  }
  const [total, paid, cost] = (await r.figs()).split("/");
  assert.notEqual(total, "2000");
  assert.equal(`${paid}/${cost}`, "1500/1000");
});

test('model mode: a charged reply for "amount 2000" and "make it 2000" still sets the bill', async () => {
  for (const said of ["amount 2000", "make it 2000"]) {
    const r = await rig(JOB_A, true);
    r.arm({ intent: "update_job", fields: { amount: 2000, amount_kind: "charged" } });
    assert.equal((await r.say(said)).card?.kind, "saved");
    assert.equal(await r.figs(), "2000/1500/1000", said);
  }
});

test("a set bill is undone back to 3000", async () => {
  const r = await rig(JOB_A);
  await r.say("amount 2000");
  assert.equal(await r.figs(), "2000/1500/1000");
  await r.say("undo");
  assert.equal(await r.figs(), "3000/1500/1000");
});
