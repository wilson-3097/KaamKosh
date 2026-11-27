// The canvas flows, end to end through the seam.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api, setToken } from "../index.js";
import { setMockNow } from "./index.js";
import { CANVAS_NOW, freshWorld, loginAs, type } from "./testkit.js";

beforeEach(() => freshWorld());
afterEach(() => setMockNow(null));

const MCB = {
  latin:
    "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.",
  hi: "शर्मा जी के घर एमसीबी बार-बार ट्रिप हो रहा था, नया एमसीबी लगाया, साढ़े चार सौ रुपये लिए।",
  en: "At Sharma ji’s house the MCB kept tripping. Fitted a new one. Took 450 rupees.",
};
const ESTIMATE =
  "Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.";
const COMPLETE = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";

describe("Imran, working alone", () => {
  beforeEach(() => loginAs("imran"));

  it("B3 to B5: the MCB sentence is saved as ₹450, then undone", async () => {
    const r = await type(MCB.latin);
    expect(r.intent).toBe("update_job");
    expect(r.transcript).toBe(MCB.latin);
    expect(r.reply.en).toBe("Saved for Sharma ji: finding, work done, ₹450 charged, received.");
    expect(r.reply.hi).toBe("शर्मा जी: नया एमसीबी लगाया, 450 रुपये मिले। सेव हो गया।");
    expect(r.card).toMatchObject({
      kind: "saved",
      title: { hi: "सेव हो गया", en: "Saved" },
      line: { hi: "नया एमसीबी लगाया", en: "Fitted a new MCB" },
      note: null,
      amount: 450,
      amount_kind: "charged",
      payment: "received",
      can_undo: true,
      is_new: true,
    });
    expect(r.card.job).toMatchObject({
      number: 10,
      customer_hi: "शर्मा जी",
      status: "completed",
      total: 450,
      payment: "received",
    });

    const { jobs } = await api.jobs();
    expect(jobs).toHaveLength(10);
    expect(jobs[0].id).toBe(r.card.job.id);
    expect(jobs[0].at).toBe(CANVAS_NOW.toISOString());

    // B7: the job page shows the sentence in the screen's language, and the place.
    const detail = await api.job(r.card.job.id);
    expect(detail.job).toMatchObject({ place: "Sector 12", place_hi: "सेक्टर 12" });
    expect(detail.timeline[0].text).toEqual({ hi: MCB.hi, en: MCB.en });

    const summary = await api.summary();
    expect(summary).toMatchObject({ received: 3750, pending: 650, jobs: 9 });

    const undone = await api.undo();
    expect(undone.intent).toBe("undo");
    expect(undone.transcript).toBeNull();
    expect(undone.card).toEqual({ kind: "done", can_undo: false });
    expect(undone.reply).toEqual({
      hi: "शर्मा जी: अपडेट हटा दिया।",
      en: "Removed the last change on Sharma ji.",
    });
    expect((await api.jobs()).jobs).toHaveLength(9);
    expect((await api.summary()).received).toBe(3300);

    // It works once.
    const again = await api.undo();
    expect(again.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(again.reply).toEqual({ hi: "हटाने को कुछ नहीं है।", en: "Nothing to remove." });
  });

  it("the same sentence typed in Hindi or English saves the same job", async () => {
    for (const text of [MCB.hi, MCB.en]) {
      const r = await type(text);
      expect(r.card).toMatchObject({ kind: "saved", amount: 450, payment: "received" });
      expect(r.card.line).toEqual({ hi: "नया एमसीबी लगाया", en: "Fitted a new MCB" });
      expect(r.card.job.customer).toBe("Sharma ji");
    }
  });

  it("'Hata do' said aloud undoes too", async () => {
    await type(MCB.latin);
    const r = await type("Hata do.");
    expect(r.intent).toBe("undo");
    expect(r.transcript).toBe("Hata do.");
    expect(r.reply.en).toBe("Removed the last change on Sharma ji.");
    expect((await api.jobs()).jobs).toHaveLength(9);
  });

  it("D6: nothing to remove", async () => {
    const r = await type("हटा दो।");
    expect(r.reply.hi).toBe("हटाने को कुछ नहीं है।");
    expect(r.card.kind).toBe("error");
  });

  it("B6: past work for Sharma ji", async () => {
    const r = await type("Sharma ji ke yahan pehle kya kiya tha?");
    expect(r.intent).toBe("ask_history");
    expect(r.reply.en).toBe("2 earlier jobs. The last one is read out.");
    expect(r.reply.hi).toBe("2 बार गए थे, पिछली बार पंखे का रेगुलेटर बदला।");
    expect(r.card.kind).toBe("answer");
    expect(r.card.about).toMatchObject({
      kind: "history",
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: null,
      place: "Sector 12",
      count: 2,
    });
    expect(
      r.card.list.map((row) => [row.at.slice(0, 10), row.text.hi, row.amount, row.payment]),
    ).toEqual([
      ["2026-11-12", "पंखे का रेगुलेटर बदला", 300, "received"],
      ["2026-10-14", "स्विचबोर्ड की वायरिंग ठीक की", 800, "received"],
    ]);
    expect(r.card.list[0]).toMatchObject({ subtitle: "Imran · 12 Nov", author_hi: "इमरान" });
  });

  it("D5: two amounts heard, the first is kept, for a customer seen before", async () => {
    const r = await type("Bose ji ke yahan pankhe ka capacitor badla, 500 rupaye liye, 600 rupaye");
    expect(r.card).toMatchObject({
      kind: "saved",
      amount: 500,
      payment: "received",
      line: { hi: "पंखे का कैपेसिटर बदला", en: "Replaced the fan capacitor" },
      note: { hi: "दो रकम सुनीं, 500 रखी।", en: "Two amounts heard. Kept ₹500." },
    });
    expect(r.card.job).toMatchObject({ customer_hi: "बोस जी", total: 500 });
    expect(r.reply.en).toMatch(/Two amounts heard\. Kept ₹500\.$/);
  });

  it("a new customer is made from the sentence and removed again by undo", async () => {
    const r = await type("Khanna ji ke yahan teen bulb badle, 150 rupaye baaki");
    expect(r.card.job).toMatchObject({
      customer: "Khanna ji",
      customer_hi: "खन्ना जी",
      payment: "pending",
    });
    expect(r.card.line).toEqual({ hi: "teen bulb badle", en: "teen bulb badle" });
    expect((await api.summary()).pending).toBe(800);
    await api.undo();
    const history = await type("Khanna ji ke yahan pehle kya kiya tha?");
    expect(history.reply.en).toBe("No work found under that name.");
  });

  it("H5 and H6: whose money is pending, then one tap moves ₹400 to received", async () => {
    const asked = await type("kiska paisa baaki hai");
    expect(asked.intent).toBe("ask_pending");
    expect(asked.card.about).toMatchObject({ kind: "pending", total: 650, count: 2 });
    expect(
      asked.card.list.map((row) => [row.job.customer_hi, row.amount, row.job_id === row.job.id]),
    ).toEqual([
      ["मेहता जी", 400, true],
      ["राव जी", 250, true],
    ]);

    const before = await api.summary();
    const paid = await api.markPaid(asked.card.list[0].job_id);
    expect(paid.intent).toBe("mark_paid");
    expect(paid.card).toMatchObject({
      kind: "saved",
      title: { hi: "सेव हो गया", en: "Saved" },
      line: { hi: "रसोई में सॉकेट लगाया", en: "Fitted a socket in the kitchen" },
      amount: 400,
      payment: "received",
      can_undo: true,
    });
    expect(paid.card.job).toMatchObject({ customer_hi: "मेहता जी", payment: "received" });

    const after = await api.summary();
    expect(after).toMatchObject({ received: 3700, pending: 250, jobs: 8 });
    expect(after.pending_jobs.map((j) => j.customer_hi)).toEqual(["राव जी"]);
    expect(after.weeks).toEqual(before.weeks);

    await api.undo();
    expect(await api.summary()).toMatchObject({ received: 3300, pending: 650 });
  });

  it("the manager's words do nothing in a one-person shop", async () => {
    const r = await type("Sab theek hai.");
    expect(r.card.kind).toBe("error");
  });
});

describe("Raju, at the service centre", () => {
  beforeEach(() => loginAs("raju"));

  it("C2: an estimate of ₹1,500 is saved on job 141", async () => {
    const r = await type(ESTIMATE);
    expect(r.reply.en).toBe("Saved on job 141 (Sharma ji, Swift): finding, need, ₹1500 estimate.");
    expect(r.reply.hi).toBe(
      "शर्मा जी, स्विफ्ट: आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, खर्चा 1500 रुपये। सेव हो गया।",
    );
    expect(r.card).toMatchObject({
      kind: "saved",
      title: { hi: "सेव हो गया", en: "Saved" },
      is_new: false,
      line: {
        hi: "आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे",
        en: "Front brake pads are worn, new ones needed",
      },
      amount: 1500,
      amount_kind: "estimate",
      can_undo: true,
    });
    expect(r.card.job).toMatchObject({ number: 141, status: "in_progress", total: 0 });

    const detail = await api.job(141);
    expect(detail.timeline).toHaveLength(1);
    expect(detail.timeline[0]).toMatchObject({
      kind: "update",
      author_hi: "राजू",
      amount: 1500,
      amount_kind: "estimate",
      text: {
        hi: "शर्मा जी की स्विफ्ट, आगे के ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।",
        en: "Sharma ji’s Swift: the front brake pads are worn. New ones are needed. It will cost 1,500 rupees.",
      },
    });
  });

  it("C4 and C3: a completion is saved, then undone and kept as removed", async () => {
    await type(ESTIMATE);
    const r = await type(COMPLETE, { screen: "job", job_id: 141 });
    expect(r.reply.en).toBe(
      "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed.",
    );
    expect(r.card).toMatchObject({
      line: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
      amount: 1500,
      amount_kind: "charged",
      status: "completed",
    });
    expect(r.card.job).toMatchObject({ status: "completed", total: 1500, confirmed: false });
    expect((await api.summary()).counts).toMatchObject({ open: 6, to_confirm: 3 });

    // J1: it shows in My work as self recorded.
    const work = await api.myWork();
    expect(work.rows[0]).toMatchObject({
      customer_hi: "शर्मा जी",
      vehicle_hi: "स्विफ्ट",
      work: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
      stamp: "self",
    });
    expect(work.rows).toHaveLength(4);

    const undone = await api.undo();
    expect(undone.reply).toEqual({
      hi: "शर्मा जी: अपडेट हटा दिया।",
      en: "Removed the last change on Sharma ji.",
    });
    const detail = await api.job(141);
    expect(detail.job.status).toBe("in_progress");
    expect(detail.timeline).toHaveLength(2);
    expect(detail.timeline[0]).toMatchObject({ deleted_by: "Raju", deleted_by_hi: "राजू" });
    expect(detail.timeline[0].deleted_at).toBe(CANVAS_NOW.toISOString());
    expect(detail.timeline[1].deleted_at).toBeNull();
    expect((await api.myWork()).rows).toHaveLength(3);
  });

  it("C5 and C6: past work on the Swift, with a colleague's rows", async () => {
    const r = await type("Sharma ji ki Swift mein pehle kya hua tha?");
    expect(r.reply.en).toBe("2 earlier visits. The last one is read out.");
    expect(r.reply.hi).toBe("2 बार आई थी, पिछली बार क्लच प्लेट बदली।");
    expect(r.card.about).toMatchObject({
      kind: "history",
      vehicle: "Swift",
      vehicle_hi: "स्विफ्ट",
      count: 2,
    });
    expect(
      r.card.list.map((row) => [
        row.at.slice(0, 10),
        row.author_hi,
        row.text.hi,
        row.amount,
        row.status,
      ]),
    ).toEqual([
      ["2026-11-03", "राजू", "क्लच प्लेट बदली", 4200, "completed"],
      ["2026-10-09", "सलीम", "सर्विस की", 2100, "completed"],
    ]);

    await type(ESTIMATE);
    await loginAs("salim");
    const asSalim = await type("स्विफ्ट में पहले क्या हुआ था?");
    expect(asSalim.card.list[0]).toMatchObject({
      author: "Raju",
      amount: 1500,
      amount_kind: "estimate",
      text: { en: "Front brake pads are worn, new ones needed" },
    });
    expect(asSalim.card.list).toHaveLength(3);
  });

  it("D1: several jobs fit a question about Sharma ji", async () => {
    const r = await type("Sharma ji ke yahan pehle kya hua tha?");
    expect(r.card.kind).toBe("answer");
    expect(r.card.about).toMatchObject({ kind: "matches", count: 2 });
    expect(r.card.title).toEqual({ hi: "2 जॉब मिले", en: "2 jobs match" });
    expect(r.card.line).toEqual({ hi: "जॉब खोलकर बोलिए।", en: "Open one and say it again." });
    expect(r.card.list.map((row) => [row.job.number, row.job.status])).toEqual([
      [141, "new"],
      [140, "in_progress"],
    ]);
  });

  it("G2: several jobs fit an update, and tapping one saves it there", async () => {
    const sentence = "Sharma ji brake pad laga diye, 500 rupaye";
    const r = await type(sentence);
    expect(r.reply).toEqual({ hi: "कौन सा जॉब?", en: "Which job?" });
    expect(r.card).toMatchObject({ kind: "question", form: "jobs" });
    expect(r.card.choices.map((c) => [c.job_id, c.job.vehicle_hi, c.text])).toEqual([
      [141, "स्विफ्ट", sentence],
      [140, "वैगनआर", sentence],
    ]);
    expect((await api.job(141)).timeline).toEqual([]);

    const choice = r.card.choices[0];
    const saved = await api.say({
      screen: "jobs",
      source: "choice",
      text: choice.text,
      job_id: choice.job_id,
    });
    expect(saved.card).toMatchObject({ kind: "saved", amount: 500 });
    expect(saved.card.job.number).toBe(141);
  });

  it("D2 and D3: no open job by that name, and which job?", async () => {
    const none = await type("Verma ji ka kaam ho gaya, 500 rupaye liye");
    expect(none.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(none.reply).toEqual({
      hi: "इस नाम का खुला जॉब नहीं मिला।",
      en: "No open job by that name.",
    });
    const which = await type("naye brake pad laga diye, 500 rupaye liye");
    expect(which.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(which.reply).toEqual({
      hi: "कौन सा जॉब? जॉब खोलकर बोलिए, या नाम बोलिए।",
      en: "Which job? Open one, or say the customer’s name.",
    });
  });

  it("the next sentence with no name goes to the job just touched", async () => {
    await type(ESTIMATE);
    const r = await type("parts ka wait hai");
    expect(r.card.job).toMatchObject({ number: 141, status: "waiting_parts" });
  });

  it("D4: the amount was not understood, the rest is saved", async () => {
    const r = await type("Sharma ji ki Swift, naye brake pad laga diye, kuch rupaye liye");
    expect(r.card).toMatchObject({
      kind: "saved",
      line: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
      amount: null,
      note: { hi: "रकम समझ नहीं आई, दोबारा बोलिए।", en: "Amount not understood. Say it again." },
    });
    expect(r.card.job).toMatchObject({ number: 141, status: "in_progress" });
  });

  it("G5 and G6: 'Nahi, amount barah sau hai' corrects the amount and keeps the old one", async () => {
    await type(ESTIMATE);
    await type(COMPLETE);
    const r = await type("Nahi, amount barah sau hai.");
    expect(r.intent).toBe("correct");
    expect(r.reply.en).toBe("Job 141 (Sharma ji, Swift): amount changed from ₹1500 to ₹1200.");
    expect(r.reply.hi).toBe("शर्मा जी, स्विफ्ट: रकम 1500 से 1200 कर दी।");
    expect(r.card).toMatchObject({
      kind: "saved",
      title: { hi: "सेव हो गया", en: "Saved" },
      line: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
      amount: 1200,
      old_amount: 1500,
      status: "completed",
      changes: [{ field: "amount", value: "1200" }],
    });
    expect(r.card.job.total).toBe(1200);

    const detail = await api.job(141);
    expect(detail.timeline[0]).toMatchObject({
      amount: 1200,
      old_amount: 1500,
      changed_by: "Raju",
      changed_by_hi: "राजू",
    });
    expect(detail.timeline[1]).toMatchObject({ amount: 1500, old_amount: null });
    expect(detail.changes).toHaveLength(1);
    expect(detail.changes[0]).toMatchObject({
      field: "amount",
      old_value: "1500",
      new_value: "1200",
      by: "Raju",
      by_hi: "राजू",
    });
    expect(detail.changes[0].update_id).toBe(detail.timeline[0].id);

    await api.undo();
    const back = await api.job(141);
    expect(back.timeline[0]).toMatchObject({ amount: 1500, old_amount: null });
    expect(back.changes).toEqual([]);
  });

  it("G3 and G1: no open job for Verma ji's Activa, Yes starts job 142", async () => {
    const sentence = "Verma ji ki Activa, self start nahi ho raha";
    const r = await type(sentence);
    expect(r.reply).toEqual({
      hi: "वर्मा जी की एक्टिवा का खुला जॉब नहीं है। नया जॉब बनाऊँ?",
      en: "No open job for Verma ji’s Activa. Start a new one?",
    });
    expect(r.card).toMatchObject({ kind: "question", form: "yes_no" });
    expect(r.card.choices).toHaveLength(1);
    expect(r.card.choices[0]).toMatchObject({ text: sentence, create: true });

    const yes = await api.say({ screen: "jobs", source: "choice", text: sentence, create: true });
    expect(yes.intent).toBe("new_job");
    expect(yes.card).toMatchObject({
      kind: "saved",
      title: { hi: "नया जॉब बन गया", en: "New job created" },
      is_new: true,
      line: { hi: "सेल्फ स्टार्ट नहीं हो रहा", en: "Self start is not working" },
    });
    expect(yes.card.job).toMatchObject({
      number: 142,
      customer_hi: "वर्मा जी",
      vehicle_hi: "एक्टिवा",
      status: "new",
      assignee: "Raju",
    });
    const { jobs } = await api.jobs();
    expect(jobs[0].number).toBe(142);
    expect(jobs.filter((j) => j.status !== "completed")).toHaveLength(8);

    await api.undo();
    expect((await api.jobs()).jobs.filter((j) => j.status !== "completed")).toHaveLength(7);
  });

  it("I1: a cost request said on a job page waits for the manager", async () => {
    const r = await type("chain set chahiye, atharah sau ka kharcha", {
      screen: "job",
      job_id: 135,
    });
    expect(r.card).toMatchObject({
      kind: "saved",
      line: { hi: "चेन सेट चाहिए", en: "Needs a chain set" },
      amount: 1800,
      amount_kind: "estimate",
    });
    const item = (await api.job(135)).timeline[0];
    expect(item).toMatchObject({
      kind: "cost_request",
      decision: null,
      decided_by: null,
      amount: 1800,
      text: {
        hi: "चेन सेट चाहिए, अठारह सौ का खर्चा है।",
        en: "A chain set is needed. It will cost 1,800 rupees.",
      },
    });

    await loginAs("meena");
    await api.decide(item.id, { decision: "no", reason: "customer_refused" });
    expect((await api.job(135)).timeline[0]).toMatchObject({
      decision: "no",
      reason: "customer_refused",
      decided_by_hi: "मीना",
    });
  });

  it("only the manager can say 'Sab theek hai'", async () => {
    const r = await type("Sab theek hai.");
    expect(r.intent).toBe("confirm_jobs");
    expect(r.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(r.reply).toEqual({
      hi: "यह सिर्फ़ मैनेजर कर सकते हैं।",
      en: "Only the manager can do this.",
    });
  });

  it("a confirmed job is closed to a technician", async () => {
    await type(COMPLETE);
    await loginAs("meena");
    await api.confirmJob(141);
    await loginAs("raju");
    const r = await type("Nahi, amount barah sau hai.", { screen: "job", job_id: 141 });
    expect(r.reply.en).toBe("This job is closed. Ask the manager.");
  });
});

describe("Meena, the manager", () => {
  beforeEach(() => loginAs("meena"));

  it("G1: a new job by voice, given to Raju for tomorrow", async () => {
    const r = await type(
      "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai.",
    );
    expect(r.intent).toBe("new_job");
    expect(r.reply).toEqual({
      hi: "वर्मा जी का नया जॉब बन गया, नंबर 142।",
      en: "New job 142 for Verma ji.",
    });
    expect(r.card).toMatchObject({
      kind: "saved",
      title: { hi: "नया जॉब बन गया", en: "New job created" },
      line: { hi: "सेल्फ स्टार्ट नहीं हो रहा", en: "Self start is not working" },
      can_undo: true,
    });
    expect(r.card.job).toMatchObject({
      number: 142,
      customer: "Verma ji",
      vehicle: "Activa",
      status: "new",
      assignee: "Raju",
      assignee_hi: "राजू",
      due: "2026-11-27",
      is_repeat: true,
    });
    const { jobs } = await api.jobs();
    expect(jobs.filter((j) => j.status !== "completed").map((j) => j.number)).toEqual([
      142, 141, 140, 139, 138, 137, 136, 135,
    ]);
    expect((await api.summary()).by_technician[0]).toMatchObject({ name: "Raju", open: 4 });
  });

  it("G4: a job is already open for that vehicle, Yes adds to it", async () => {
    const sentence = "Naya job, Sharma ji ki Swift, brake se awaaz aa rahi hai";
    const r = await type(sentence);
    expect(r.reply).toEqual({
      hi: "शर्मा जी की स्विफ्ट का जॉब पहले से खुला है। उसी में जोड़ूँ?",
      en: "A job is already open for Sharma ji’s Swift. Add to it?",
    });
    expect(r.card).toMatchObject({ kind: "question", form: "yes_no" });
    expect(r.card.choices[0]).toMatchObject({ job_id: 141, text: sentence });
    const yes = await api.say({ screen: "jobs", source: "choice", text: sentence, job_id: 141 });
    expect(yes.card.job.number).toBe(141);
    expect((await api.job(141)).timeline).toHaveLength(1);
  });

  it("H2 and H3: 'Sab theek hai' confirms the two waiting jobs, and undo withdraws the OK", async () => {
    const r = await type("Sab theek hai.");
    expect(r.intent).toBe("confirm_jobs");
    expect(r.reply).toEqual({ hi: "2 जॉब पक्के हो गए।", en: "2 jobs confirmed." });
    expect(r.card).toMatchObject({ kind: "done", can_undo: true, count: 2 });
    expect(r.card.jobs.map((j) => j.number)).toEqual([134, 133]);

    const s = await api.summary();
    expect(s.counts.to_confirm).toBe(0);
    expect(s.to_confirm).toEqual([]);
    const detail = await api.job(133);
    expect(detail.job).toMatchObject({ confirmed: true, confirmed_by_hi: "मीना" });

    // Salim's work on 133 is now attested by the employer.
    await loginAs("salim");
    expect((await api.myWork()).rows[0]).toMatchObject({ job_id: 133, stamp: "employer" });

    await loginAs("meena");
    const again = await type("सब ठीक है।");
    expect(again.reply.en).toBe("Nothing is waiting.");
    // That other session's undo does not hold the OK; the one that gave it does.
    const fresh = await api.undo();
    expect(fresh.reply.en).toBe("Nothing to remove.");
  });

  it("the OK by tap can be withdrawn by the session that gave it", async () => {
    const r = await api.confirmAll();
    expect(r.reply.en).toBe("2 jobs confirmed.");
    expect(r.transcript).toBeNull();
    const undone = await api.undo();
    expect(undone.reply).toEqual({
      hi: "2 जॉब का पक्का हटा दिया।",
      en: "Withdrew the OK on 2 jobs.",
    });
    expect((await api.summary()).counts.to_confirm).toBe(2);
  });

  it("counts by voice", async () => {
    const r = await type("Kitne job parts ke wait mein hain?");
    expect(r.intent).toBe("ask_count");
    expect(r.reply).toEqual({
      hi: "3 जॉब पार्ट्स के इंतज़ार में हैं।",
      en: "3 jobs are waiting for parts.",
    });
    expect(r.card.about).toBeNull();
    expect(r.card.list.map((row) => row.job.number)).toEqual([139, 138, 137]);
  });
});

describe("once-only", () => {
  it("each tap of the same action is a new action", async () => {
    await loginAs("imran");
    const sentence = "Gupta ji ke yahan teen bulb badle, 150 rupaye liye";
    await type(sentence);
    await type(sentence);
    expect((await api.jobs()).jobs).toHaveLength(11);
  });
});

describe("fixes from the review", () => {
  it("team: an amount said as received is a payment note, not a second charge", async () => {
    await loginAs("raju");
    const done = await type(COMPLETE);
    expect(done.card.job).toMatchObject({ number: 141, total: 1500 });
    const paid = await type("Sharma ji ki Swift, pandrah sau rupaye mil gaye", { job_id: 141 });
    expect(paid.card).toMatchObject({
      kind: "saved",
      amount: 1500,
      amount_kind: "payment",
      payment: "received",
    });
    expect(paid.card.job).toMatchObject({ number: 141, total: 1500, payment: "received" });
    expect(paid.reply.en).toBe("Saved on job 141 (Sharma ji, Swift): ₹1500 received.");
    expect((await api.job(141)).timeline[0]).toMatchObject({
      amount: 1500,
      amount_kind: "payment",
    });
  });

  it("solo: 'char sau rupaye mil gaye' marks the one pending job paid, and makes no new job", async () => {
    await loginAs("imran");
    const paid = await type("Mehta ji se char sau rupaye mil gaye");
    expect(paid.intent).toBe("mark_paid");
    expect(paid.reply.en).toBe("Saved for Mehta ji: ₹400 received.");
    expect(await api.summary()).toMatchObject({ received: 3700, pending: 250, jobs: 8 });
    expect((await api.jobs()).jobs).toHaveLength(9);
    await api.undo();
    expect(await api.summary()).toMatchObject({ received: 3300, pending: 650, jobs: 8 });
  });

  it("a correction that names another customer or job never changes the last job", async () => {
    await loginAs("raju");
    const saved = await type("Iyer ji ki i20, starter kharab hai, do hazaar ka kharcha hai");
    expect(saved.card.job.number).toBe(138);
    const before = (await api.job(138)).timeline[0].amount;

    const other = await type("Nahi, Sharma ji ka amount barah sau hai");
    expect(other.card).toMatchObject({ kind: "question", form: "jobs" });
    const missing = await type("Nahi, job 999 ka amount barah sau hai");
    expect(missing.card).toMatchObject({ kind: "error", doubt: true });
    expect((await api.job(138)).timeline[0].amount).toBe(before);
    expect((await api.job(138)).changes).toEqual([]);

    // Naming the job itself, or no one, still corrects it.
    const named = await type("Nahi, Iyer ji ka amount barah sau hai");
    expect(named.reply.en).toBe("Job 138 (Iyer ji, i20): amount changed from ₹2000 to ₹1200.");
  });

  it("a correction answered from the question card corrects the chosen job", async () => {
    await loginAs("imran");
    await type("Gupta ji ke yahan bulb badla, 500 rupaye liye");
    const asked = await type("Nahi, Sharma ji ka amount barah sau hai");
    expect(asked.card).toMatchObject({ kind: "question", form: "jobs" });
    expect(asked.card.choices).toHaveLength(2);
    const choice = asked.card.choices[0];
    const fixed = await api.say({
      screen: "jobs",
      source: "choice",
      text: choice.text,
      job_id: choice.job_id,
    });
    expect(fixed.intent).toBe("correct");
    expect(fixed.card.job).toMatchObject({ id: choice.job_id, customer: "Sharma ji", total: 1200 });
    const gupta = (await api.jobs()).jobs.find((j) => j.customer === "Gupta ji" && j.total === 500);
    expect(gupta).toBeTruthy();
  });

  it("undo of a new job is refused once someone else added work to it", async () => {
    const meena = await loginAs("meena");
    const made = await type("Naya job, Verma ji ki Activa, self start nahi ho raha");
    expect(made.card.job.number).toBe(142);
    await loginAs("raju");
    await type("Verma ji ki Activa, self start theek kiya, saat sau rupaye, gaadi de di");
    setToken(meena.token);
    const undone = await type("Hata do");
    expect(undone.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(undone.reply.en).toBe("That job changed since. Say a new update.");
    const row = (await api.jobs()).jobs.find((j) => j.number === 142);
    expect(row).toMatchObject({ status: "completed", total: 700 });
  });

  it("undo of a correction is refused once the job has a later update", async () => {
    const raju = await loginAs("raju");
    await type("Iyer ji ki i20, starter kharab hai, pandrah sau ka kharcha hai");
    await type("Nahi, amount barah sau hai");
    await loginAs("salim");
    await type("Iyer ji ki i20, starter badal diya, gaadi de di");
    setToken(raju.token);
    const undone = await api.undo();
    expect(undone.card).toEqual({ kind: "error", retry: false, doubt: true });
    const amounts = (await api.job(138)).timeline.map((u) => u.amount);
    expect(amounts).toContain(1200);
    expect(amounts).not.toContain(1500);
  });

  it("undo of a correction still works while nothing was added", async () => {
    await loginAs("raju");
    await type("Iyer ji ki i20, starter kharab hai, pandrah sau ka kharcha hai");
    await type("Nahi, amount barah sau hai");
    const undone = await api.undo();
    expect(undone.card).toEqual({ kind: "done", can_undo: false });
    expect((await api.job(138)).timeline[0].amount).toBe(1500);
  });
});
