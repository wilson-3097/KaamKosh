// The live adapter's calls added for the gap screens: what goes out, and the shape that comes back.
// The shapes below are real answers of the running API (trimmed).

import { afterEach, describe, expect, it, vi } from "vitest";
import { liveAdapter } from "./index.js";
import { normalizeHeard, normalizeHeld, normalizeJobDetail, normalizeSay } from "./normalize.js";
import { answer, fieldsOf, JOB, SAVED, stubFetch } from "./testkit.js";

const TOKEN = "tok-1";
const ID = "3b0c6c0e-7a5b-4f0e-9d53-0d6f1f1f2a11";

afterEach(() => vi.unstubAllGlobals());

async function sent(name, args = [], reply = answer(200, {})) {
  const fetch = stubFetch(reply);
  const result = await liveAdapter(name, { token: TOKEN, args, clientId: ID });
  const [path, init] = fetch.mock.calls[0];
  return { result, path, init };
}

const LINE = { hi: "ठीक", en: "Fine" };

describe("jobs and export carry every filter", () => {
  it("jobs(filters): the API's own query names", async () => {
    const { path, init } = await sent(
      "jobs",
      [
        {
          status: ["new", "in_progress"],
          payment: "due",
          sort: "due_high",
          repeat: true,
          q: "sharma ji",
        },
      ],
      answer(200, { jobs: [], counts: {}, groups: [] }),
    );
    expect(init.method).toBe("GET");
    const params = new URLSearchParams(path.split("?")[1]);
    expect(path.startsWith("/api/jobs?")).toBe(true);
    expect(params.get("status")).toBe("new,in_progress");
    expect(params.get("payment")).toBe("due");
    expect(params.get("sort")).toBe("due_high");
    expect(params.get("repeat")).toBe("1");
    expect(params.get("q")).toBe("sharma ji");
  });

  it("jobs() with no filters is the bare path", async () => {
    expect((await sent("jobs", [{}], answer(200, { jobs: [] }))).path).toBe("/api/jobs");
  });

  it("the list's counts, groups and shown: a flat group is flagged", async () => {
    const { result } = await sent(
      "jobs",
      [{ sort: "amount_high" }],
      answer(200, {
        jobs: [
          { ...JOB, id: 1 },
          { ...JOB, id: 2 },
        ],
        counts: { all: 81, pending: 3 },
        groups: [{ day: "", label: { hi: "", en: "" }, ids: [1, 2, 99] }],
      }),
    );
    expect(result.shown).toBe(2);
    expect(result.flat).toBe(true);
    expect(result.counts).toMatchObject({ all: 81, pending: 3, late: 0, mine: 0 });
    // a group never names a job that is not in `jobs`
    expect(result.groups[0].ids).toEqual([1, 2]);
  });

  it("exportJobs(filters) sends the same query", async () => {
    const { path } = await sent("exportJobs", [{ payment: "due" }], answer(200, "Job,Date\n"));
    expect(path).toBe("/api/jobs/export.csv?payment=due");
  });
});

describe("say: hold and lang", () => {
  it("lang goes with audio only, hold only when true", async () => {
    const audio = new Blob(["x"], { type: "audio/webm" });
    const withAudio = await sent(
      "say",
      [{ screen: "jobs", source: "voice", audio, hold: true, lang: "kn" }],
      answer(200, SAVED),
    );
    expect(fieldsOf(withAudio.init.body)).toMatchObject({ hold: "true", lang: "kn" });
    const typed = await sent(
      "say",
      [{ screen: "jobs", source: "typed", text: "x", lang: "kn" }],
      answer(200, SAVED),
    );
    expect(fieldsOf(typed.init.body).lang).toBeUndefined();
  });
});

describe("a reply: heard, reply_lang, held, insight, receipt", () => {
  const reply = {
    mode: { speech: "sarvam", nlu: "rules", limited: false },
    transcript: "brake pad badla, 300 rupaye",
    intent: "update_job",
    reply: LINE,
    card: {
      kind: "saved",
      is_new: false,
      job: JOB,
      changes: [],
      line: null,
      can_undo: false,
      note: null,
      old_amount: null,
    },
    ms: { stt: 0, nlu: 1, total: 2 },
    held: { id: "h-1", commit_after_ms: 4000 },
    heard: {
      text: "brake pad badla, 300 rupaye",
      spans: [{ start: 17, end: 20, kind: "money", value: 300 }],
    },
    reply_lang: "en",
    receipt: {
      status: "held",
      ok: true,
      saved: false,
      what: LINE,
      changes: [{ field: "amount", label: { en: "Amount", hi: "रकम" }, from: 1500, to: 1200 }],
      warnings: [
        { code: "amount_unusual", text: { en: "₹80,000 is far from the usual", hi: "x" } },
      ],
      next: [{ action: "commit", label: LINE, held_id: "h-1" }],
    },
  };

  it("held gets its line, the receipt changes get before and after", () => {
    const out = normalizeSay(reply);
    expect(out.held).toEqual({ id: "h-1", line: LINE, commit_after_ms: 4000 });
    expect(out.receipt.changes[0]).toMatchObject({
      before: 1500,
      after: 1200,
      from: 1500,
      to: 1200,
    });
    expect(out.receipt.warnings[0].code).toBe("amount_unusual");
    expect(out.reply_lang).toBe("en");
    expect(out.refused).toBeNull();
  });

  it("a reply with none of these has them as null, never undefined", () => {
    const out = normalizeSay({
      ...reply,
      held: undefined,
      heard: undefined,
      reply_lang: undefined,
      receipt: undefined,
    });
    expect(out).toMatchObject({
      held: null,
      heard: null,
      reply_lang: null,
      insight: null,
      refused: null,
    });
  });

  it("insight keeps its result; a refusal is the receipt's reason", () => {
    const insight = normalizeSay({
      ...reply,
      intent: "ask_hisaab",
      insight: { reply: LINE, result: { kind: "figures" } },
    });
    expect(insight.insight.result.kind).toBe("figures");
    const refused = normalizeSay({
      ...reply,
      card: { kind: "error", retry: false, doubt: false },
      receipt: {
        status: "failed",
        ok: false,
        saved: false,
        what: LINE,
        reason: { code: "not_allowed", text: LINE },
      },
    });
    expect(refused.refused).toEqual({ code: "not_allowed", text: LINE });
  });

  it("the payment said twice is flagged", () => {
    const out = normalizeSay({
      ...reply,
      held: undefined,
      reply: { en: '₹2,400 was just saved. To add it again, say "phir se".', hi: "x" },
      card: { kind: "error", retry: false, doubt: false },
    });
    expect(out.repeatPayment).toBe(true);
  });

  it("heard spans that do not fit the text or overlap are dropped", () => {
    const heard = normalizeHeard({
      text: "abcdef",
      spans: [
        { start: 2, end: 4, kind: "name" },
        { start: 3, end: 5, kind: "money", value: 1 },
        { start: 4, end: 99, kind: "money" },
        { start: 0, end: 1, kind: "phone" },
      ],
    });
    expect(heard.spans.map((s) => [s.start, s.end])).toEqual([
      [0, 1],
      [2, 4],
    ]);
    expect(normalizeHeard(null)).toBeNull();
  });
});

describe("held sentences: four endings", () => {
  const saved = {
    status: "committed",
    response: { ...SAVED, receipt: { status: "saved", ok: true, saved: true, what: LINE } },
  };

  it("saved", () => {
    expect(normalizeHeld(saved, { call: "commit" }).outcome).toBe("saved");
  });

  it("drifted: the job changed meanwhile (an error card and no receipt)", () => {
    const drifted = {
      status: "committed",
      response: {
        transcript: "x",
        intent: "answer",
        reply: {
          en: "The job changed meanwhile, so nothing was saved. Please say it again.",
          hi: "x",
        },
        card: { kind: "error", retry: false, doubt: true },
      },
    };
    const out = normalizeHeld(drifted, { call: "commit" });
    expect(out.outcome).toBe("drifted");
    expect(out.response.card.kind).toBe("error");
  });

  it("a cancel is cancelled; a commit that finds it cancelled is gave_up", () => {
    const gone = { status: "cancelled", response: null };
    expect(normalizeHeld(gone, { call: "cancel" }).outcome).toBe("cancelled");
    expect(normalizeHeld(gone, { call: "commit" }).outcome).toBe("gave_up");
  });

  it("commitHeld and cancelHeld tell the live adapter which call it is", async () => {
    const gone = answer(200, { status: "cancelled", response: null });
    expect((await sent("commitHeld", ["h-1"], gone)).result.outcome).toBe("gave_up");
    expect((await sent("cancelHeld", ["h-1"], gone)).result.outcome).toBe("cancelled");
  });
});

describe("the new reads", () => {
  it("hints: GET /api/hints?screen=", async () => {
    const { path, result } = await sent(
      "hints",
      ["jobs"],
      answer(200, { screen: "jobs", hints: [{ say: LINE, why: LINE }, { nonsense: true }] }),
    );
    expect(path).toBe("/api/hints?screen=jobs");
    expect(result.hints).toEqual([{ say: LINE, why: LINE }]);
  });

  it("brief and today: null line and null money stay null", async () => {
    const brief = await sent(
      "brief",
      [],
      answer(200, {
        line: null,
        due_today: 0,
        late: 0,
        pending_total: null,
        pending_jobs: [],
        say: [],
      }),
    );
    expect(brief.path).toBe("/api/brief");
    expect(brief.result).toMatchObject({ line: null, pending_total: null, pending_jobs: [] });
    const today = await sent(
      "today",
      [],
      answer(200, {
        sentences: 6,
        jobs_saved: 1,
        money: null,
        taps_saved: 24,
        line: LINE,
        month: { sentences: 19, jobs: 17, money: null, line: LINE },
      }),
    );
    expect(today.path).toBe("/api/today");
    expect(today.result.money).toBeNull();
    expect(today.result.month.sentences).toBe(19);
  });

  it("words and deleteWord", async () => {
    const list = await sent(
      "words",
      [],
      answer(200, {
        words: [{ entity: "customer", id: 8, name: "Sharma ji", alias: "Sharman ji" }],
      }),
    );
    expect(list.path).toBe("/api/words");
    expect(list.result.words).toHaveLength(1);
    const del = await sent(
      "deleteWord",
      [{ entity: "customer", id: 8, alias: "Sharman ji" }],
      answer(200, { ok: true }),
    );
    expect(del.init.method).toBe("DELETE");
    expect(del.path).toBe("/api/words?entity=customer&id=8&alias=Sharman+ji");
    expect(del.result).toEqual({ ok: true });
  });

  it("bill: kind and lang, links null without a phone", async () => {
    const reply = {
      kind: "remind",
      text: LINE,
      phone: null,
      wa_url: null,
      upi_url: null,
      due: 1800,
    };
    const { path, result } = await sent("bill", [37, "remind", { lang: "hi" }], answer(200, reply));
    expect(path).toBe("/api/jobs/37/bill?kind=remind&lang=hi");
    expect(result).toEqual(reply);
  });
});

describe("editContact: a customer's phone or place", () => {
  it("is said on the job's page as a sentence, as the voice does", async () => {
    const phone = await sent(
      "editContact",
      [37, { field: "phone", value: "9876543210" }],
      answer(200, SAVED),
    );
    expect(phone.path).toBe("/api/say");
    expect(fieldsOf(phone.init.body)).toMatchObject({
      screen: "job",
      source: "typed",
      job_id: "37",
      text: "number 9876543210 hai",
    });
    const place = await sent(
      "editContact",
      [37, { field: "place", value: "Rohini" }],
      answer(200, SAVED),
    );
    expect(fieldsOf(place.init.body).text).toBe("jagah Rohini hai");
  });
});

describe("the job as a form", () => {
  const detail = {
    job: {
      ...JOB,
      total: 1000,
      paid: 600,
      advance: 0,
      due_amount: 400,
      payment: "partial",
      visit_time: "10:00",
      confirmed: false,
      status: "completed",
    },
    timeline: [
      { id: 1, amount: 1500, amount_kind: "estimate", at: "x", transcript: "t", author: "a" },
    ],
    changes: [
      {
        id: 5,
        update_id: null,
        field: "amount",
        old_value: "1500",
        new_value: "1000",
        by: "Raju",
        by_hi: "राजू",
        at: "x",
      },
    ],
    items: [
      { id: 1, description: "wiring", amount: 800, minutes: null },
      { id: 2, description: "switch", amount: 300, minutes: null },
    ],
  };

  it("payment state, estimate, discount, confirm state and the change log", () => {
    const { job, log, items_total } = normalizeJobDetail(detail);
    expect(job.payment_state).toBe("partial");
    expect(job.amount_kind).toBe("total");
    expect(job.estimate).toMatchObject({ amount: 1500, update_id: 1 });
    expect(job.discount).toBe(100);
    expect(job.visit_time).toBe("10:00");
    expect(job.confirm).toMatchObject({ state: "awaiting", by: null });
    expect(items_total).toBe(1100);
    expect(log[0]).toMatchObject({ field: "amount", before: "1500", after: "1000", by: "Raju" });
  });

  it("an estimate only: amount_kind estimate; an unpaid job; a confirmed one", () => {
    const only = normalizeJobDetail({
      ...detail,
      job: { ...detail.job, total: 0, payment: null, confirmed: true, confirmed_by: "Meena" },
      items: [],
    });
    expect(only.job.amount_kind).toBe("estimate");
    expect(only.job.payment_state).toBe("unpaid");
    expect(only.job.discount).toBeNull();
    expect(only.job.confirm).toMatchObject({ state: "confirmed", by: "Meena" });
  });
});

describe("errors", () => {
  it("a 429 slow_down carries the seconds to wait", async () => {
    stubFetch(answer(429, { error: "slow_down" }, { "Retry-After": "12" }));
    await expect(
      liveAdapter("say", {
        token: TOKEN,
        args: [{ screen: "jobs", source: "typed", text: "x" }],
        clientId: ID,
      }),
    ).rejects.toMatchObject({
      code: "slow_down",
      status: 429,
      retryAfter: 12,
    });
  });

  it("a recording over the limit is too_large even when the web server's body is its own", async () => {
    stubFetch(answer(413, { statusCode: 413, error: "Payload Too Large" }));
    await expect(
      liveAdapter("say", {
        token: TOKEN,
        args: [{ screen: "jobs", source: "voice", audio: new Blob(["x"]) }],
        clientId: ID,
      }),
    ).rejects.toMatchObject({
      code: "too_large",
      status: 413,
    });
  });

  it("a technician's refusals keep the server's code", async () => {
    stubFetch(answer(403, { error: "not_allowed" }));
    await expect(
      liveAdapter("bill", { token: TOKEN, args: [37, "bill", {}] }),
    ).rejects.toMatchObject({ code: "not_allowed" });
  });
});
