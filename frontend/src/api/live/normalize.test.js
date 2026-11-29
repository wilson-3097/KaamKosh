import { describe, expect, it } from "vitest";
import {
  decisionBody,
  normalizeAsk,
  normalizeCard,
  normalizeChat,
  normalizeCustomer,
  normalizeHealth,
  normalizeHeld,
  normalizeHisaab,
  normalizeJobDetail,
  normalizeJobs,
  normalizeMe,
  normalizeMyWork,
  normalizePassport,
  normalizeReceipt,
  normalizeSay,
  normalizeSummary,
  normalizeTimelineItem,
  SAVED_TITLE,
} from "./normalize.js";
import { FEATURES, JOB, LOGIN_RAJU, MODE, SAVED, TIMELINE_ITEM } from "./testkit.js";

const frozen = (value) => {
  if (value && typeof value === "object") {
    for (const inner of Object.values(value)) frozen(inner);
    Object.freeze(value);
  }
  return value;
};

describe("sessions", () => {
  it("health always has a features list", () => {
    expect(normalizeHealth({ mode: MODE, version: "0.0.0", features: FEATURES }).features).toBe(
      FEATURES,
    );
    expect(normalizeHealth({ mode: MODE, version: "0.0.0" }).features).toEqual([]);
  });

  it("me keeps a null team code null and a manager's code as it is", () => {
    const raju = normalizeMe(LOGIN_RAJU);
    expect(raju.shop.team_code).toBeNull();
    expect(raju.token).toBe(LOGIN_RAJU.token);
    expect(raju.user).toEqual(LOGIN_RAJU.user);
    const meena = normalizeMe({ ...LOGIN_RAJU, shop: { ...LOGIN_RAJU.shop, team_code: "2ZGLRB" } });
    expect(meena.shop.team_code).toBe("2ZGLRB");
  });

  it("me fills a missing team code with null", () => {
    const { team_code: _code, ...shop } = LOGIN_RAJU.shop;
    expect(normalizeMe({ ...LOGIN_RAJU, shop }).shop.team_code).toBeNull();
  });
});

describe("jobs", () => {
  it("keeps a real job as it is", () => {
    expect(normalizeJobs({ jobs: [JOB] })).toMatchObject({ jobs: [JOB], shown: 1 });
  });

  it("answers an empty list for a missing one", () => {
    expect(normalizeJobs(null)).toMatchObject({ jobs: [], groups: [], shown: 0, flat: false });
  });

  it("job detail: the place pair, the timeline and the change log are always there", () => {
    const detail = normalizeJobDetail({
      job: {
        ...JOB,
        complaint: "brake se awaaz aa rahi hai",
        complaint_t: null,
        place: "Sector 12",
      },
      timeline: [TIMELINE_ITEM],
    });
    expect(detail.job.place).toBe("Sector 12");
    expect(detail.job.place_hi).toBe("Sector 12");
    expect(detail.job.complaint_t).toBeNull();
    expect(detail.timeline).toHaveLength(1);
    expect(detail.changes).toEqual([]);
  });
});

describe("timeline items", () => {
  it("keeps an ordinary update: kind update, decision null, its text", () => {
    const item = normalizeTimelineItem(TIMELINE_ITEM);
    expect(item.kind).toBe("update");
    expect(item.decision).toBeNull();
    expect(item.text).toEqual(TIMELINE_ITEM.text);
    expect(item.old_amount).toBe(1500);
    expect(item.changed_by_hi).toBe("राजू");
  });

  it("an unanswered cost request is kind cost_request with decision null", () => {
    const item = normalizeTimelineItem({
      ...TIMELINE_ITEM,
      kind: "cost_request",
      decision: "pending",
      amount_kind: "estimate",
    });
    expect(item.kind).toBe("cost_request");
    expect(item.decision).toBeNull();
  });

  it("names a cost request by its decision when the kind is missing", () => {
    const { kind: _kind, ...old } = TIMELINE_ITEM;
    expect(normalizeTimelineItem({ ...old, decision: "pending" }).kind).toBe("cost_request");
    expect(normalizeTimelineItem(old).kind).toBe("update");
  });

  it("reads approved as yes and sent_back as no, with the reason and who", () => {
    const yes = normalizeTimelineItem({
      ...TIMELINE_ITEM,
      kind: "cost_request",
      decision: "approved",
      decided_by: "Meena",
      decided_by_hi: "मीना",
      decided_at: "2026-11-27T19:27:17.202Z",
    });
    expect(yes).toMatchObject({ decision: "yes", decided_by: "Meena", decided_by_hi: "मीना" });
    const no = normalizeTimelineItem({
      ...TIMELINE_ITEM,
      kind: "cost_request",
      decision: "sent_back",
      reason: "customer_refused",
    });
    expect(no).toMatchObject({ kind: "cost_request", decision: "no", reason: "customer_refused" });
  });

  it("falls back to transcript_t, then to the words as said, when text is null", () => {
    const pair = normalizeTimelineItem({ ...TIMELINE_ITEM, text: null });
    expect(pair.text).toEqual(TIMELINE_ITEM.transcript_t);
    const raw = normalizeTimelineItem({ ...TIMELINE_ITEM, text: null, transcript_t: null });
    expect(raw.text).toEqual({ hi: TIMELINE_ITEM.transcript, en: TIMELINE_ITEM.transcript });
  });

  it("a missing transcript_t, diagnosis_t or work_done_t pair becomes null", () => {
    const { transcript_t, diagnosis_t, work_done_t, ...bare } = TIMELINE_ITEM;
    const item = normalizeTimelineItem(bare);
    expect(item.transcript_t).toBeNull();
    expect(item.diagnosis_t).toBeNull();
    expect(item.work_done_t).toBeNull();
  });

  it("a Paid tap has no sentence: the API's own line is not something the worker said", () => {
    // backend/src/say/apply.ts applyPayment: the transcript is empty, the line is written by the API.
    const line = { hi: "1400 रुपये मिले", en: "₹1400 received" };
    const tap = {
      ...TIMELINE_ITEM,
      transcript: "",
      transcript_t: line,
      text: line,
      work: null,
      work_done: null,
      work_done_t: null,
      amount: 1400,
      amount_kind: "payment",
      payment: "received",
      status: null,
      old_amount: null,
    };
    const item = normalizeTimelineItem(tap);
    expect(item.text).toBeNull();
    expect(item).toMatchObject({ amount: 1400, amount_kind: "payment", payment: "received" });
    // A job with no total: no amount and no kind, and the line is "Payment received".
    const bare = normalizeTimelineItem({
      ...tap,
      amount: null,
      amount_kind: null,
      text: { hi: "पैसे मिले", en: "Payment received" },
    });
    expect(bare.text).toBeNull();
    // A payment the worker did say keeps its sentence.
    const said = normalizeTimelineItem({ ...tap, transcript: "Sharma ji ne 1400 de diye" });
    expect(said.text).toEqual(line);
    // So does any other row whose words are missing: only a payment loses its line.
    expect(normalizeTimelineItem({ ...tap, amount_kind: "charged" }).text).toEqual(line);
  });

  it("keeps a parts cost row's amount kind", () => {
    const cost = normalizeTimelineItem({ ...TIMELINE_ITEM, amount: 180, amount_kind: "cost" });
    expect(cost.amount_kind).toBe("cost");
  });

  it("marks a parts cost row's sentence as said only when it is not the API's own line", () => {
    const cost = { ...TIMELINE_ITEM, amount: 180, amount_kind: "cost" };
    const own = { hi: "सामान 180 का आया", en: "Parts cost 180 rupees" };
    // Saved beside an update: no sentence of its own.
    expect(normalizeTimelineItem({ ...cost, transcript: "", text: own }).said).toBeNull();
    // A seeded row: a sentence, but the same generated line.
    const seeded = { ...cost, transcript: "saamaan 180 ka aaya", text: own };
    expect(normalizeTimelineItem(seeded).said).toBeNull();
    // A sentence that was only a parts cost.
    const said = { hi: "तार 180 का लाया", en: "Bought wire for 180" };
    expect(normalizeTimelineItem({ ...cost, text: said }).said).toEqual(said);
    // Any other row has none.
    expect(normalizeTimelineItem(TIMELINE_ITEM).said).toBeNull();
  });

  it("does not change what came in", () => {
    const item = frozen(structuredClone({ ...TIMELINE_ITEM, decision: "pending", text: null }));
    expect(() => normalizeTimelineItem(item)).not.toThrow();
  });
});

describe("the decide request", () => {
  it("sends approved with no reason, even if one was passed", () => {
    expect(decisionBody({ decision: "yes" })).toEqual({ decision: "approved" });
    expect(decisionBody({ decision: "yes", reason: "not_needed" })).toEqual({
      decision: "approved",
    });
    expect("reason" in decisionBody({ decision: "yes", reason: undefined })).toBe(false);
  });

  it("sends sent_back with its reason", () => {
    expect(decisionBody({ decision: "no", reason: "wrong_amount" })).toEqual({
      decision: "sent_back",
      reason: "wrong_amount",
    });
  });
});

describe("the saved card", () => {
  it("reads amount, amount_kind, payment and status from changes", () => {
    const { card } = normalizeSay(SAVED, { team: true });
    expect(card).toMatchObject({
      kind: "saved",
      amount: 1500,
      amount_kind: "charged",
      payment: null,
      status: "completed",
      old_amount: null,
      is_new: false,
      can_undo: true,
      note: null,
      line: SAVED.card.line,
    });
    expect(card.title).toEqual(SAVED_TITLE.saved);
    expect(card.changes).toEqual(SAVED.card.changes);
    expect(card.job).toEqual(SAVED.card.job);
  });

  it("has nulls when the save carried none of them (a typed name fix)", () => {
    const card = normalizeCard({
      kind: "saved",
      is_new: false,
      job: JOB,
      changes: [{ field: "customer", value: "Sharma ji" }],
      line: null,
      can_undo: true,
      note: null,
      old_amount: null,
    });
    expect(card).toMatchObject({ amount: null, amount_kind: null, payment: null, status: null });
  });

  it("an estimate is in the card, not in the job's total", () => {
    const card = normalizeCard({
      ...SAVED.card,
      job: { ...JOB, total: 0 },
      changes: [
        { field: "needs", value: "naye lagane padenge" },
        { field: "amount", value: 1500 },
        { field: "amount_kind", value: "estimate" },
      ],
    });
    expect(card).toMatchObject({ amount: 1500, amount_kind: "estimate", status: null });
  });

  it("a payment tap carries the payment", () => {
    const card = normalizeCard({
      ...SAVED.card,
      changes: [
        { field: "amount", value: 2400 },
        { field: "amount_kind", value: "payment" },
        { field: "payment", value: "received" },
      ],
    });
    expect(card).toMatchObject({ amount: 2400, amount_kind: "payment", payment: "received" });
  });

  it("a correction keeps its old amount beside the new one, and its parts cost", () => {
    const card = normalizeCard({
      ...SAVED.card,
      changes: [{ field: "amount", value: 1200 }],
      old_amount: 1500,
      parts_cost: 180,
    });
    expect(card).toMatchObject({ amount: 1200, old_amount: 1500, parts_cost: 180 });
  });

  it("a decision has no amount block and cannot be undone", () => {
    const card = normalizeCard({
      ...SAVED.card,
      changes: [
        { field: "decision", value: "sent_back" },
        { field: "reason", value: "customer_refused" },
      ],
      can_undo: false,
    });
    expect(card).toMatchObject({ amount: null, amount_kind: null, can_undo: false });
  });

  it("words the heading from is_new: a new job only in a service centre", () => {
    const fresh = { ...SAVED.card, is_new: true };
    expect(normalizeCard(fresh, { team: true }).title).toEqual(SAVED_TITLE.newJob);
    expect(normalizeCard(fresh, { team: false }).title).toEqual(SAVED_TITLE.saved);
    expect(normalizeCard(SAVED.card, { team: true }).title).toEqual(SAVED_TITLE.saved);
  });
});

describe("the answer card", () => {
  const history = {
    kind: "answer",
    about: {
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: null,
      vehicle_hi: null,
      place: "Sector 12",
      count: 2,
      kind: "history",
      total: null,
    },
    list: [
      {
        title: "pankhe ka regulator badla",
        subtitle: "Imran · 22 Nov",
        amount: 300,
        payment: "received",
        job_id: 11,
        text: { hi: "पंखे का रेगुलेटर बदला", en: "Replaced the fan regulator" },
      },
    ],
  };

  it("history: about gets place_hi, rows keep their text", () => {
    const card = normalizeCard(history);
    expect(card.about).toEqual({ ...history.about, place_hi: null });
    expect(card.list).toEqual(history.list);
  });

  it("history: a row with no text pair shows its title", () => {
    const { text: _text, ...row } = history.list[0];
    const card = normalizeCard({ ...history, list: [row] });
    expect(card.list[0].text).toEqual({
      hi: "pankhe ka regulator badla",
      en: "pankhe ka regulator badla",
    });
  });

  it("pending: rows get `at` from the job, the day it was finished first", () => {
    const done = { ...JOB, id: 10, completed_at: "2026-11-20T09:00:00.000Z", payment: "pending" };
    const open = { ...JOB, id: 12, completed_at: null, payment: "pending" };
    const row = (job) => ({
      title: "81 · Bose ji",
      subtitle: "completed",
      amount: 1400,
      payment: "pending",
      job_id: job.id,
      job,
    });
    const card = normalizeCard({
      kind: "answer",
      about: {
        customer: "",
        customer_hi: "",
        vehicle: null,
        vehicle_hi: null,
        place: null,
        count: 2,
        kind: "pending",
        total: 3800,
      },
      list: [row(done), row(open)],
    });
    expect(card.about).toMatchObject({ kind: "pending", customer: "", total: 3800, count: 2 });
    expect(card.list[0].at).toBe("2026-11-20T09:00:00.000Z");
    expect(card.list[1].at).toBe(JOB.at);
    expect(card.list[0].job).toEqual(done);
  });

  it("several jobs match: reply_parts become the matches shape", () => {
    const parts = {
      title: { hi: "2 जॉब मिले", en: "2 jobs match" },
      line: { hi: "जॉब खोलकर बोलिए।", en: "Open one and say it again." },
    };
    const response = normalizeSay({
      mode: MODE,
      transcript: "Sharma ji ka kaam ho gaya",
      intent: "update_job",
      reply: { hi: "2 जॉब मिले। जॉब खोलकर बोलिए।", en: "2 jobs match. Open one and say it again." },
      reply_parts: parts,
      card: {
        kind: "answer",
        about: null,
        list: [
          {
            title: "140 · Sharma ji",
            subtitle: "",
            amount: null,
            payment: null,
            job_id: 36,
            job: JOB,
          },
          {
            title: "141 · Sharma ji",
            subtitle: "",
            amount: null,
            payment: null,
            job_id: 37,
            job: JOB,
          },
        ],
      },
      ms: { stt: 0, nlu: 0, total: 5 },
    });
    expect(response.card.about).toEqual({
      kind: "matches",
      count: 2,
      customer: null,
      customer_hi: null,
      vehicle: null,
      vehicle_hi: null,
      place: null,
      place_hi: null,
      total: null,
    });
    expect(response.card.title).toEqual(parts.title);
    expect(response.card.line).toEqual(parts.line);
    expect(response.card.list).toHaveLength(2);
    expect(response.reply_parts).toEqual(parts);
  });

  it("a plain count keeps about null and has no title", () => {
    const card = normalizeCard({ kind: "answer", about: null, list: [] });
    expect(card.about).toBeNull();
    expect("title" in card).toBe(false);
  });
});

describe("the question card", () => {
  const jobChoice = (id) => ({
    title: "140 · Sharma ji · WagonR 4321",
    subtitle: "in progress · Salim",
    text: "Sharma ji brake pad laga diye, 500 rupaye",
    job_id: id,
    job: { ...JOB, id },
  });
  const newJob = {
    title: "New job",
    title_t: { hi: "नया जॉब", en: "New job" },
    subtitle: "Verma ji · Activa",
    text: "Verma ji ki Activa, service kar di",
    create: true,
  };

  it("several jobs: the jobs form", () => {
    const card = normalizeCard({ kind: "question", choices: [jobChoice(36), jobChoice(37)] });
    expect(card.form).toBe("jobs");
    expect(card.choices).toHaveLength(2);
  });

  it("one choice that is not a job: yes or no", () => {
    expect(normalizeCard({ kind: "question", choices: [newJob] }).form).toBe("yes_no");
  });

  it("one choice that is a job, or a job beside New job: the jobs form", () => {
    expect(normalizeCard({ kind: "question", choices: [jobChoice(36)] }).form).toBe("jobs");
    expect(normalizeCard({ kind: "question", choices: [jobChoice(36), newJob] }).form).toBe("jobs");
  });

  it("keeps the hands-free fields", () => {
    const card = normalizeCard({
      kind: "question",
      choices: [newJob],
      expires_at: "2026-11-28T06:31:00.000Z",
      timeout_reply: { hi: "सेव नहीं हुआ", en: "Not saved." },
    });
    expect(card.expires_at).toBe("2026-11-28T06:31:00.000Z");
    expect(card.timeout_reply.en).toBe("Not saved.");
  });
});

describe("the other cards and the response", () => {
  it("done: the OK keeps its count and jobs, an undo has neither", () => {
    const ok = normalizeCard({ kind: "done", can_undo: true, count: 1, jobs: [JOB] });
    expect(ok).toEqual({ kind: "done", can_undo: true, count: 1, jobs: [JOB] });
    expect(normalizeCard({ kind: "done", can_undo: false })).toEqual({
      kind: "done",
      can_undo: false,
    });
  });

  it("error: retry and doubt are booleans", () => {
    expect(normalizeCard({ kind: "error", retry: true, doubt: false })).toEqual({
      kind: "error",
      retry: true,
      doubt: false,
    });
    expect(normalizeCard({ kind: "error" })).toEqual({ kind: "error", retry: false, doubt: false });
  });

  it("a response with no card (hands-free ignored) keeps reply and card null", () => {
    const response = normalizeSay({
      mode: MODE,
      transcript: "",
      intent: "ignored",
      reply: null,
      card: null,
      ms: { stt: 0, nlu: 0, total: 1 },
    });
    expect(response).toMatchObject({ intent: "ignored", reply: null, card: null, mode: MODE });
  });

  it("leaves an open_chat card for the adapter", () => {
    expect(normalizeCard({ kind: "open_chat", text: "kitna kamaya?" })).toEqual({
      kind: "open_chat",
      text: "kitna kamaya?",
    });
  });
});

describe("the summary", () => {
  const base = {
    tiles: { open: [JOB, JOB], overdue: [JOB], waiting_parts: [], awaiting_ok: [JOB] },
    today: { open: 2, waiting_parts: 0, completed_today: 1, line: { hi: "…", en: "…" } },
    counts: { open: 2, overdue: 1, waiting_parts: 0, to_confirm: 1 },
  };

  it("manager: counts, to_confirm and by_technician", () => {
    const summary = normalizeSummary({
      ...base,
      kind: "manager",
      to_confirm: [JOB],
      by_technician: [{ id: 3, name: "Raju", name_hi: "राजू", open: 3 }],
    });
    expect(summary.kind).toBe("manager");
    expect(summary.counts).toEqual(base.counts);
    expect(summary.to_confirm).toEqual([JOB]);
    expect(summary.by_technician).toEqual([
      { id: 3, name: "Raju", name_hi: "राजू", open: 3, done_today: 0 },
    ]);
  });

  it("manager: missing lists are read from the tiles, or empty", () => {
    const { counts: _counts, ...noCounts } = base;
    const summary = normalizeSummary({ ...noCounts, kind: "manager" });
    expect(summary.to_confirm).toEqual([JOB]);
    expect(summary.by_technician).toEqual([]);
    expect(summary.counts).toEqual({ open: 2, overdue: 1, waiting_parts: 0, to_confirm: 1 });
  });

  it("solo: the money fields at the top level", () => {
    const weeks = [
      { from: "2026-11-02", to: "2026-11-08", earned: 2850 },
      { from: "2026-11-23", to: "2026-11-29", earned: 200 },
    ];
    const summary = normalizeSummary({
      ...base,
      kind: "solo",
      month: "2026-11",
      received: 2900,
      pending: 3800,
      jobs: 7,
      pending_jobs: [JOB],
      weeks,
    });
    expect(summary).toMatchObject({
      kind: "solo",
      month: "2026-11",
      received: 2900,
      pending: 3800,
      jobs: 7,
      weeks,
    });
    expect(summary.pending_jobs).toEqual([JOB]);
    expect("to_confirm" in summary).toBe(false);
  });
});

describe("my work and the passport", () => {
  const row = {
    job_id: 28,
    at: "2026-11-24T05:30:00.000Z",
    customer: "Qureshi ji",
    customer_hi: "कुरैशी जी",
    vehicle: "Thar",
    vehicle_hi: "थार",
    work: { hi: "सर्विस की", en: "Serviced" },
    stamp: "employer",
  };

  it("my work keeps its rows, link and token", () => {
    const work = {
      count: 1,
      rows: [row],
      passport_url: "/p/Y-XVS4JTv3LcZ1VigQ4__6pc",
      passport_token: "Y-XVS4JTv3LcZ1VigQ4__6pc",
    };
    expect(normalizeMyWork(work)).toEqual({
      ...work,
      counts: { employer: 1, self: 0, since: row.at },
    });
  });

  it("my work reads the token from the link when it is not sent", () => {
    const work = normalizeMyWork({
      rows: [],
      passport_url: "https://kaamkosh.example/p/Y-XVS4JTv3LcZ1VigQ4__6pc",
    });
    expect(work.passport_token).toBe("Y-XVS4JTv3LcZ1VigQ4__6pc");
    expect(work.count).toBe(0);
  });

  it("the passport keeps its name, trade, count and rows", () => {
    const page = {
      name: "Raju",
      name_hi: "राजू",
      trade: { hi: "गाड़ी मैकेनिक", en: "Vehicle technician" },
      count: 29,
      rows: [{ at: row.at, work: row.work, stamp: "employer" }],
    };
    expect(normalizePassport(page)).toEqual(page);
    expect(normalizePassport({ name: "Sonu", rows: [] })).toEqual({
      name: "Sonu",
      name_hi: "Sonu",
      trade: null,
      count: 0,
      rows: [],
    });
  });
});

describe("what the redesign added to the old shapes", () => {
  it("a job detail always has neighbors, items, earlier and a visit number", () => {
    const bare = normalizeJobDetail({ job: JOB, timeline: [], changes: [] });
    expect(bare.neighbors).toEqual({ prev_id: null, next_id: null });
    expect(bare.items).toEqual([]);
    expect(bare.earlier).toEqual([]);
    expect(bare.job.visit_number).toBeNull();
    const full = normalizeJobDetail({
      job: { ...JOB, visit_number: 3 },
      neighbors: { prev_id: 36, next_id: null },
      timeline: [],
      changes: [],
      items: [{ id: 1, description: "Pads", amount: 500, minutes: null }],
      earlier: [{ id: 30, number: 120, at: "2026-10-01T05:00:00Z", work: "service", amount: 2100 }],
    });
    expect(full.job.visit_number).toBe(3);
    expect(full.neighbors).toEqual({ prev_id: 36, next_id: null });
    expect(full.items).toHaveLength(1);
    expect(full.earlier[0].number).toBe(120);
  });

  it("a summary reads its tile lists as jobs and keeps today", () => {
    const today = { open: 1, waiting_parts: 0, completed_today: 0, line: { hi: "", en: "" } };
    const summary = normalizeSummary({
      kind: "manager",
      tiles: {
        open: [{ ...JOB, customer_hi: null }],
        overdue: [],
        waiting_parts: [],
        awaiting_ok: [],
      },
      today,
      to_confirm: [],
      by_technician: [{ id: 3, name: "Raju", open: 1, done_today: 2 }],
    });
    expect(summary.tiles.open[0].customer_hi).toBe("Sharma ji");
    expect(summary.tiles.awaiting_ok).toEqual([]);
    expect(summary.today).toBe(today);
    expect(summary.by_technician[0]).toMatchObject({ name_hi: "Raju", done_today: 2 });
  });

  it("a summary with no tiles has empty tile lists", () => {
    const summary = normalizeSummary({ kind: "solo" });
    expect(summary.tiles).toEqual({ open: [], overdue: [], waiting_parts: [], awaiting_ok: [] });
  });

  it("my work counts its rows by stamp when the API sent no counts, and keeps sent ones", () => {
    const rows = [
      { job_id: 2, at: "2026-11-26T05:00:00Z", stamp: "employer" },
      { job_id: 1, at: "2026-11-20T05:00:00Z", stamp: "self" },
    ];
    const worked = normalizeMyWork({ rows, passport_url: "/p/abc" });
    expect(worked.counts).toEqual({ employer: 1, self: 1, since: "2026-11-20T05:00:00Z" });
    const sent = normalizeMyWork({
      rows,
      counts: { employer: 9, self: 8, since: "2026-01-01T00:00:00Z" },
      passport_url: "/p/abc",
    });
    expect(sent.counts).toEqual({ employer: 9, self: 8, since: "2026-01-01T00:00:00Z" });
  });

  it("a receipt has its lists, its reason and its job cleaned", () => {
    const receipt = normalizeReceipt({
      status: "failed",
      ok: false,
      saved: false,
      what: { hi: "", en: "No network." },
      job: { ...JOB, customer_hi: null },
    });
    expect(receipt).toMatchObject({
      changes: [],
      created: [],
      updated: [],
      removed: [],
      warnings: [],
      next: [],
      items: [],
      reason: null,
      money: null,
    });
    expect(receipt.job.customer_hi).toBe("Sharma ji");
    expect(normalizeReceipt({ status: "answered" }).job).toBeNull();
  });

  it("a say without a receipt stays without one", () => {
    expect("receipt" in normalizeSay({ ...SAVED })).toBe(false);
  });
});

describe("hisaab, the chat, a customer and a held sentence", () => {
  it("hisaab defaults its lists and the average, and gives every person a Devanagari name", () => {
    const hisaab = normalizeHisaab({
      month: "2026-11",
      earned: { value: 0, jobs: 0 },
      spent: { value: 0, kept: 0 },
      pending: { value: 0, jobs: 0 },
      people: { kind: "customers", rows: [{ id: 1, name: "Sharma ji", jobs: 2, value: 900 }] },
    });
    expect(hisaab.earned).toEqual({ value: 0, jobs: 0, average: null, last_month: 0 });
    expect(hisaab.months).toEqual([]);
    expect(hisaab.work_types).toEqual([]);
    expect(hisaab.people.rows[0].name_hi).toBe("Sharma ji");
    expect(normalizeHisaab({ month: "2026-11" }).people.rows).toEqual([]);
  });

  it("hisaab does not change what it was given", () => {
    const input = frozen({
      month: "2026-11",
      earned: { value: 1, jobs: 1, average: 1, last_month: 0 },
      people: { kind: "technicians", rows: [{ id: 3, name: "Raju", jobs: 1, value: 1 }] },
    });
    expect(() => normalizeHisaab(input)).not.toThrow();
  });

  it("the chat is always a list of messages, each with a reply and a result or null", () => {
    expect(normalizeChat(null)).toEqual({ messages: [] });
    expect(normalizeChat({})).toEqual({ messages: [] });
    const chat = normalizeChat({
      messages: [
        { id: 1, role: "user", text: "q", at: "t" },
        {
          id: 2,
          role: "app",
          text: "a",
          reply: { hi: "अ", en: "a" },
          result: { kind: "figures" },
          at: "t",
        },
      ],
    });
    expect(chat.messages[0]).toMatchObject({ reply: null, result: null });
    expect(chat.messages[1].result).toEqual({ kind: "figures" });
  });

  it("an answer of the chat has a transcript and a result or null", () => {
    const out = normalizeAsk({ reply: { hi: "", en: "x" }, mode: MODE });
    expect(out).toMatchObject({ transcript: null, result: null });
    expect(normalizeAsk({ transcript: "t", result: { kind: "table" } })).toMatchObject({
      transcript: "t",
      result: { kind: "table" },
    });
  });

  it("a customer page falls back for the Hindi name and place, defaults stats, reads its jobs", () => {
    const page = normalizeCustomer({
      customer: { id: 1, name: "Sharma ji", place: "Sector 12" },
      jobs: [{ ...JOB, customer_hi: null }],
      stats: { jobs: 4, earned: 500 },
    });
    expect(page.customer).toMatchObject({
      name_hi: "Sharma ji",
      place_hi: "Sector 12",
      phone: null,
      since: null,
    });
    expect(page.stats).toEqual({ jobs: 4, earned: 500, paid: 0, pending: 0 });
    expect(page.jobs[0].customer_hi).toBe("Sharma ji");
    expect(page.latest).toBeNull();
  });

  it("a held result reads its response as a say, or keeps it null", () => {
    const committed = normalizeHeld({ status: "committed", response: SAVED }, { team: true });
    expect(committed.response.card.title).toEqual(SAVED_TITLE.saved);
    expect(normalizeHeld({ status: "cancelled", response: null }, { call: "cancel" })).toEqual({
      status: "cancelled",
      response: null,
      outcome: "cancelled",
    });
  });
});
