// Item amounts said with what the speaker took: a cost or purchase word beside each item makes them the parts cost;
// with none, a short two-option question is asked and a tap saves exactly that reading (Job 43 stays asked).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;

// [sentence, language of the reply that is checked, the question's words]
const ASKED: [string, RegExp][] = [
  // as heard on the fake mic (hg04, hi05)
  [
    "Harish जी का Daiza, Element का 300, Waya का 150, मैंने 800 लिए।",
    /Are ₹300 and ₹150 your parts cost, or what you charged\?/,
  ],
  [
    "कविता जी का TV ₹500 का, router ₹200 का, मैंने ₹400 लिए।",
    /Are ₹500 and ₹200 your parts cost, or what you charged\?/,
  ],
  ["Sharma ji ka TV 200, pankhe 400, maine 1000 liye", /Are ₹200 and ₹400 your parts cost/],
  ["शर्मा जी का TV 200, पंखा 400, मैंने 1000 लिए", /Are ₹200 and ₹400 your parts cost/],
  ["ಶರ್ಮಾ ಅವರ TV 200, ಫ್ಯಾನ್ 400, 1000 ತೆಗೆದುಕೊಂಡೆ", /Are ₹200 and ₹400 your parts cost/],
  ["শর্মা বাবুর TV 200, ফ্যান 400, 1000 নিলাম", /Are ₹200 and ₹400 your parts cost/],
  ["ஷர்மா வீட்டு TV 200, fan 400, 1000 வாங்கினேன்", /Are ₹200 and ₹400 your parts cost/],
  ["Sharma ji TV ke 200, fan ke 400, took 1000", /Are ₹200 and ₹400 your parts cost/],
];

test("no cost word: one short question, two taps, nothing saved until one is tapped", async () => {
  for (const [text, q] of ASKED) {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const before = (await kit.db.query("SELECT 1 FROM job_update")).length;
    const said = await kit.say(t, { text });
    assert.equal(said.card?.kind, "question", text);
    assert.match(said.reply?.en ?? "", q, text);
    assert.ok((said.reply?.en ?? "").length < 110, "short");
    for (const l of ["hi", "kn", "bn", "ta"] as const) assert.match(said.reply?.[l] ?? "", /₹/, l);
    assert.equal((await kit.db.query("SELECT 1 FROM job_update")).length, before);
    const choices = said.card?.kind === "question" ? said.card.choices : [];
    assert.equal(choices.length, 2, text);
    // the first tap is the parts-cost reading: items summed as cost, the money taken as the bill
    const tapped = await kit.say(t, { text: choices[0]?.text ?? "", source: "choice" });
    assert.equal(tapped.card?.kind, "saved", text);
  }
});

test("a cost or purchase word beside each item: parts cost and bill, no question", async () => {
  for (const text of [
    "Harish ji ka geyser, element kharide 300, wire laya 150, maine 800 liye.",
    "Harish ji ka geyser, element 300 ka laya, wire 150 ka laya, maine 800 liye",
    "Harish ji ka geyser, element mangaya 300 ka, wire mangaya 150 ka, maine 800 liye.",
    "Harish ji ka geyser, element ka part 300, wire ka maal 150, maine 800 liye.",
    "हरीश जी का गीजर, एलिमेंट खरीदे 300, वायर मंगाया 150, मैंने 800 लिए",
    "Harish ji ka geyser, element ka kharcha 300, wire ka kharcha 150, maine 800 liye.",
    "Harish ji ka geyser bought element 300, bought wire 150, took 800",
    "ಹರೀಶ್ ಅವರ ಗೀಸರ್, ಎಲಿಮೆಂಟ್ 300 ಖರ್ಚಾಯಿತು, ವೈರ್ 150 ಖರ್ಚಾಯಿತು, 800 ತೆಗೆದುಕೊಂಡೆ",
    "হরিশ বাবুর গিজার, এলিমেন্ট 300 খরচ হলো, তার 150 খরচ হলো, 800 নিলাম",
    "ஹரிஷ் geyser, element 300 செலவானது, wire 150 செலவானது, 800 வாங்கினேன்",
  ]) {
    const kit = await makeKit();
    const t = await kit.login(...IMRAN);
    const said = await kit.say(t, { text });
    assert.equal(said.card?.kind, "saved", `${text} ${JSON.stringify(said.reply)}`);
    const id = said.card?.kind === "saved" ? said.card.job.id : 0;
    const r = await kit.app.inject({
      method: "GET",
      url: `/api/jobs/${id}`,
      headers: { authorization: `Bearer ${t}` },
    });
    const d = r.json() as { job: { total: number; cost: number; profit: number } };
    assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [800, 450, 350], text);
  }
});

test("a part fitted for N after 'liye' is the parts cost, not a second bill", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const r = await kit.say(token, {
    text: "Malik ji ka pankha badla, 1500 liye, 400 ka naya pankha laga",
    source: "voice",
    hold: "true",
  });
  const j = r.card?.kind === "saved" ? r.card.job : null;
  assert.deepEqual([j?.total, j?.paid, j?.cost], [1500, 1500, 400]);
});

test("an advance with work and no bill keeps the job in progress; 'make it N' corrects the saved job", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const a = await kit.say(token, {
    text: "Started the new flat wiring for Chopra ji, took 3000 advance",
    source: "voice",
  });
  assert.equal(a.card?.kind === "saved" ? a.card.job.status : null, "in_progress");
  for (const fix of ["sorry, make it 750", "change it to 750", "actually 750", "sorry 750"]) {
    const k = await makeKit();
    const t = await k.login(...IMRAN);
    await k.say(t, { text: "Bose ji fan repair, 700 received", source: "voice" });
    const b = await k.say(t, { text: fix, source: "voice", correction: "true" });
    const j = b.card?.kind === "saved" ? b.card.job : null;
    assert.deepEqual([j?.customer, j?.total, j?.paid], ["Bose ji", 750, 750], fix);
  }
});
