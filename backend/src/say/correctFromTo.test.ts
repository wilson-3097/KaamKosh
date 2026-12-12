// A figure changed from one value to another on an open job ("700 ki jagah 800 mile", "instead of 700 I got 800"):
// the field that holds the old figure is replaced, never added to, and no bill line is made of the words around it.
// Job 42 (Dec 2026): «इंस्टेड ऑफ 700 फॉर थिस जॉब ई गो 800» made two bill lines, «ऑफ़» ₹700 and «गो» ₹800.
// kn, bn, ta: draft, needs native review.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";
import { readFromTo } from "./jobVoice.ts";

after(closeTestDb);

const HEARD = "इंस्टेड ऑफ 700 फॉर थिस जॉब ई गो 800";

/** A job open on its page with the figures `setup` says; `model` gives the shop a model key. */
async function rig(setup: string[], model = false) {
  const kit = await makeKit({ env: model ? { LLM_API_KEY: "l" } : {} });
  const token = await kit.login("9000000002", "222222");
  const r = await kit.say(token, { text: "Vilsan ji ka naya job, fan kharab" });
  const id = r.card?.kind === "saved" ? r.card.job.id : 0;
  assert.ok(id > 0);
  const say = (text: string) =>
    kit.say(token, { screen: "job", job_id: String(id), text, lang: "hi" });
  const tap = (text: string) =>
    kit.say(token, { screen: "job", job_id: String(id), text, lang: "hi", source: "choice" });
  for (const t of setup) assert.equal((await say(t)).card?.kind, "saved", t);
  const figs = async () => {
    const j = (
      await kit.db.query<{ total: number; paid: number }>(
        "SELECT total, paid FROM job WHERE id = $1",
        [id],
      )
    )[0];
    const cost = (
      await kit.db.query<{ n: number }>(
        "SELECT coalesce(sum(amount), 0)::int AS n FROM job_update WHERE job_id = $1 AND deleted_at IS NULL AND amount_kind = 'cost'",
        [id],
      )
    )[0];
    const items = await kit.db.query<{ description: string }>(
      "SELECT description FROM job_item WHERE job_id = $1 AND deleted_at IS NULL AND kind = 'charge'",
      [id],
    );
    return {
      total: j?.total,
      paid: j?.paid,
      cost: cost?.n,
      items: items.map((i) => i.description),
    };
  };
  return { kit, say, tap, figs };
}

const JOB = ["bill 2000", "700 mile", "parts cost 500"];
const START = { total: 2000, paid: 700, cost: 500, items: [] };

const RECEIVED: [string, string][] = [
  ["hi (Job 42 as heard)", HEARD],
  ["hi (nukta)", "इंस्टेड ऑफ़ 700 फ़ॉर थिस जॉब ई गो 800"],
  ["hi", "700 की जगह 800 मिले"],
  ["hi", "मिले 700 से 800 कर दो"],
  ["hi", "ग़लत 700 था 800 है"],
  ["en", "instead of 700 I got 800 for this job"],
  ["en", "I got 800 instead of 700"],
  ["en", "I updated the amount I got from 700 to 800"],
  ["en", "received was 700 now 800"],
  ["hinglish", "700 ki jagah 800 mile"],
  ["hinglish", "700 nahi 800 mile"],
  ["hinglish", "pehle 700 mile the ab 800"],
  ["kn", "700 ಬದಲು 800 ಸಿಕ್ಕಿತು"],
  ["kn", "700 ರಿಂದ 800 ಮಾಡಿ"],
  ["bn", "700-র বদলে 800 পেয়েছি"],
  ["bn", "700 থেকে 800 করো"],
  ["ta", "700-க்கு பதிலாக 800 வாங்கினேன்"],
  ["ta", "700-லிருந்து 800 ஆக மாற்று"],
];

for (const [lang, said] of RECEIVED)
  test(`${lang}: "${said}" replaces the money received, 700 to 800, and adds no bill line`, async () => {
    const r = await rig(JOB);
    const out = await r.say(said);
    assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
    assert.deepEqual(await r.figs(), { ...START, paid: 800 });
  });

test("with a model key the Job 42 sentence is read by the rules: the model's two bill lines never land", async () => {
  const r = await rig(JOB, true);
  // a model that misreads it: two bill lines named by the words around the figures
  r.kit.respond(() =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              intent: "update_job",
              target: {
                named: false,
                job_number: null,
                ref: null,
                alternatives: [],
                customer_said: null,
                place_said: null,
                vehicle_said: null,
                plate_last4: null,
              },
              items: [
                { description: "ऑफ़", amount: 700 },
                { description: "गो", amount: 800 },
              ],
              fields: {
                complaint: null,
                diagnosis: null,
                work_done: "ऑफ़, गो",
                parts: [],
                needs: null,
                amount: 1500,
                amount_kind: "charged",
                payment: null,
                status: null,
                due: null,
                assignee_said: null,
              },
              correct: null,
              count_type: null,
            }),
          },
        },
      ],
    }),
  );
  const out = await r.say(HEARD);
  assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
  assert.deepEqual(await r.figs(), { ...START, paid: 800 });
});

test("the bill and the parts cost are changed the same way when the words say them", async () => {
  const r = await rig(JOB);
  assert.equal((await r.say("bill 2000 ki jagah 2500")).card?.kind, "saved");
  assert.deepEqual(await r.figs(), { ...START, total: 2500 });
  assert.equal((await r.say("parts 500 se 600 kar do")).card?.kind, "saved");
  assert.deepEqual(await r.figs(), { ...START, total: 2500, cost: 600 });
  // no field said: the job's own figure tells which
  assert.equal((await r.say("2500 की जगह 3000")).card?.kind, "saved");
  assert.deepEqual(await r.figs(), { ...START, total: 3000, cost: 600 });
});

test("undo puts the money received back", async () => {
  const r = await rig(JOB);
  await r.say("700 ki jagah 800 mile");
  assert.equal((await r.figs()).paid, 800);
  await r.say("undo");
  assert.deepEqual(await r.figs(), START);
});

test("a figure that is none of the job's is asked about, nothing saved", async () => {
  const r = await rig(JOB);
  // a field said that does not hold the figure: told so
  for (const said of ["instead of 900 I got 800", HEARD.replace("700", "900")]) {
    const out = await r.say(said);
    assert.notEqual(out.card?.kind, "saved", said);
    assert.match(out.reply?.en ?? "", /not a figure of this job/, said);
    assert.deepEqual(await r.figs(), START, said);
  }
  // no field said: which of the job's figures is it
  const out = await r.say("900 ki jagah 800");
  assert.equal(out.card?.kind, "question");
  assert.deepEqual(await r.figs(), START);
});

test("a figure two fields hold, with no field said, is asked about", async () => {
  const r = await rig(["bill 700", "700 mile"]);
  const out = await r.say("700 ki jagah 800");
  assert.equal(out.card?.kind, "question");
  assert.deepEqual(await r.figs(), { total: 700, paid: 700, cost: 0, items: [] });
});

test("Job 42 as it was (bill 700, all received): asks to raise the bill too; Yes sets both, one undo puts both back", async () => {
  const r = await rig(["bill 700", "700 mile", "parts cost 500"]);
  const before = { total: 700, paid: 700, cost: 500, items: [] };
  const out = await r.say(HEARD);
  assert.equal(out.card?.kind, "question", out.reply?.en);
  assert.equal(
    out.reply?.en,
    "Received ₹800 is more than the bill ₹700. Raise the bill to ₹800 too?",
  );
  for (const l of ["hi", "kn", "bn", "ta"] as const) assert.match(out.reply?.[l] ?? "", /800/);
  assert.deepEqual(await r.figs(), before, "nothing saved before a tap");
  const choices = out.card?.kind === "question" ? out.card.choices : [];
  assert.deepEqual(
    choices.map((c) => c.title),
    ["Yes", "No"],
  );
  const no = await r.tap(choices[1]?.text ?? "");
  assert.notEqual(no.card?.kind, "saved");
  assert.deepEqual(await r.figs(), before, "No saves nothing");
  const yes = await r.tap(choices[0]?.text ?? "");
  assert.equal(yes.card?.kind, "saved", yes.reply?.en);
  assert.match(yes.reply?.en ?? "", /Bill set to ₹800 too/);
  assert.deepEqual(await r.figs(), { ...before, total: 800, paid: 800 });
  await r.say("undo");
  assert.deepEqual(await r.figs(), before, "one undo puts the bill and the money received back");
});

test("no bill yet: money received is the bill too, the reply says so, and one undo takes both off", async () => {
  for (const said of [
    "got 800",
    "800 mile",
    "मुझे 800 मिले",
    "800 ಸಿಕ್ಕಿತು",
    "800 পেয়েছি",
    "800 வாங்கினேன்",
  ]) {
    const r = await rig([]);
    const out = await r.say(said);
    assert.equal(out.card?.kind, "saved", said);
    assert.match(out.reply?.en ?? "", /Bill set to ₹800 too/, said);
    assert.match(out.reply?.hi ?? "", /बिल भी ₹800/, said);
    assert.deepEqual(await r.figs(), { total: 800, paid: 800, cost: 0, items: [] }, said);
    await r.say("undo");
    assert.deepEqual(await r.figs(), { total: 0, paid: 0, cost: 0, items: [] }, said);
  }
});

test("no bill yet, then a change of the money received: the bill follows it, no question, one undo", async () => {
  for (const said of ["instead of 800 I got 900", "800 ki jagah 900", "800 की जगह 900 मिले"]) {
    const r = await rig(["800 mile"]);
    const out = await r.say(said);
    assert.equal(out.card?.kind, "saved", `${said}: ${out.reply?.en}`);
    assert.match(out.reply?.en ?? "", /Bill set to ₹900 too/, said);
    assert.deepEqual(await r.figs(), { total: 900, paid: 900, cost: 0, items: [] }, said);
    await r.say("undo");
    assert.deepEqual(await r.figs(), { total: 800, paid: 800, cost: 0, items: [] }, said);
  }
});

test("bill and received both 700, no field said: tapping Received asks to raise the bill too", async () => {
  const r = await rig(["bill 700", "700 mile"]);
  const q = await r.say("700 ki jagah 800");
  const received = (q.card?.kind === "question" ? q.card.choices : []).find((c) =>
    /received/i.test(c.title),
  );
  assert.ok(received);
  const ask = await r.tap(received.text);
  assert.equal(ask.card?.kind, "question", ask.reply?.en);
  assert.match(ask.reply?.en ?? "", /Raise the bill to ₹800 too/);
  const yes = (ask.card?.kind === "question" ? ask.card.choices : [])[0];
  assert.equal((await r.tap(yes?.text ?? "")).card?.kind, "saved");
  assert.deepEqual(await r.figs(), { total: 800, paid: 800, cost: 0, items: [] });
});

test("a bill already said: money received says nothing about the bill", async () => {
  const r = await rig(["bill 800"]);
  const out = await r.say("800 mile");
  assert.equal(out.card?.kind, "saved");
  assert.doesNotMatch(out.reply?.en ?? "", /Bill set/);
});

test("a part with its price is still a bill line", async () => {
  const r = await rig(JOB);
  assert.equal((await r.say("fan 700 laga diya")).card?.kind, "saved");
  const f = await r.figs();
  assert.equal(f.total, 2700);
  assert.equal(f.paid, 1400); // the 700 said for the new work is received too (default paid, 12 Dec 2026)
});

test("work said with two figures and a common word is still work, never a change", async () => {
  for (const [setup, said] of [
    [JOB, "fan nahi chal raha tha, capacitor 200, labour 300"],
    [["bill 2000"], "bill 2000 tha, ab 500 mile"],
    [JOB, "pehle 700 mile the, ab 300 aur mile"],
    [JOB, "instead of repair, motor badli 1500, 1000 mile"],
  ] as const) {
    const r = await rig([...setup]);
    const before = await r.figs();
    const out = await r.say(said);
    assert.notEqual(out.reply?.en ?? "", "", said);
    const after = await r.figs();
    // whatever the general rules made of it, no figure was replaced by a smaller one
    assert.ok((after.total ?? 0) >= (before.total ?? 0), `${said}: bill`);
    assert.ok((after.paid ?? 0) >= (before.paid ?? 0), `${said}: received`);
  }
});

test("sentences that only look like a change are not one", () => {
  for (const t of [
    "fan nahi chal raha tha, capacitor 200, labour 300",
    "bill 2000 tha, ab 500 mile",
    "pehle 500 mile the, ab 300 aur mile",
    "1000 me se 700 mil gaye, kaam ho gaya",
    "instead of repair, motor badli 1500, 1000 mile",
    "1000 me se 700 mile",
    "700 mile, ab 300 baaki",
    "battery ki jagah nayi battery 800",
    "fan 700 laga diya",
    "700 se 800 ke beech",
    "bill 2000, 700 mile",
  ])
    assert.equal(readFromTo(t), null, t);
  assert.deepEqual(readFromTo("700 se 800 kar do"), { old: 700, value: 800, about: null });
  assert.deepEqual(readFromTo("800 instead of 700 received"), {
    old: 700,
    value: 800,
    about: "received",
  });
});
