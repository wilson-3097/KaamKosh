import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { istDay } from "@/lib/format.js";
import { ApiError, api, setToken } from "../index.js";
import { MEENA_TEAM_CODE } from "./db.js";
import { setMockNow } from "./index.js";
import { STORE_KEY } from "./store.js";
import { CANVAS_NOW, failure, freshWorld, loginAs, type } from "./testkit.js";

beforeEach(() => freshWorld());
afterEach(() => {
  vi.restoreAllMocks();
  setMockNow(null);
});

describe("sessions", () => {
  it("health needs no session", async () => {
    expect(await api.health()).toEqual({
      mode: { speech: "none", nlu: "rules", limited: false },
      version: "mock",
      features: expect.arrayContaining(["signup"]),
    });
  });

  it("logs in, answers me, and logs out", async () => {
    const session = await loginAs("raju");
    expect(session.user).toEqual({
      id: 3,
      name: "Raju",
      name_hi: "राजू",
      role: "technician",
      shop_name: "Meena Service Centre",
    });
    expect(session.shop).toEqual({
      id: 2,
      name: "Meena Service Centre",
      kind: "team",
      team_code: MEENA_TEAM_CODE,
    });
    expect(session.token).toEqual(expect.any(String));
    const me = await api.me();
    expect(me.features).toEqual([
      "new_job",
      "correct",
      "manager",
      "refresh",
      "money",
      "cost_request",
      "my_work",
      "signup",
    ]);
    expect(me.token).toBeUndefined();
    expect(await api.logout()).toBeNull();
    expect((await failure(api.me())).code).toBe("no_session");
  });

  it("accepts a number written with +91 and spaces", async () => {
    const session = await api.login({ mobile: "+91 90000 00001", otp: "111111" });
    expect(session.user.name_hi).toBe("इमरान");
    expect(session.shop.team_code).toBeUndefined();
  });

  it("rejects calls with no session", async () => {
    const error = await failure(api.jobs());
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.code).toBe("no_session");
  });

  it("rejects a wrong OTP, and slows down after five wrong tries", async () => {
    for (let i = 0; i < 5; i += 1) {
      const error = await failure(api.login({ mobile: "9000000001", otp: "123456" }));
      expect(error.status).toBe(401);
      expect(error.code).toBe("bad_login");
    }
    const blocked = await failure(api.login({ mobile: "9000000001", otp: "111111" }));
    expect(blocked.status).toBe(429);
    expect(blocked.code).toBe("slow_down");
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(blocked.retryAfter).toBeLessThanOrEqual(60);
    // Another number is not blocked, and the block ends with the minute.
    expect((await api.login({ mobile: "9000000002", otp: "222222" })).user.name).toBe("Meena");
    setMockNow(new Date(CANVAS_NOW.getTime() + 61 * 1000));
    expect((await api.login({ mobile: "9000000001", otp: "111111" })).user.name).toBe("Imran");
  });

  it("answers bad_request for a login with no fields", async () => {
    expect((await failure(api.login({}))).code).toBe("bad_request");
  });

  it("rejects with network when the browser is offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const error = await failure(api.health());
    expect(error.code).toBe("network");
    expect(error.status).toBe(0);
  });
});

describe("jobs", () => {
  it("lists Imran's work newest first, as the canvas draws it", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    expect(jobs).toHaveLength(9);
    expect(jobs.slice(0, 6).map((j) => [j.customer_hi, j.work.hi, j.total, j.payment])).toEqual([
      ["गुप्ता जी", "गीज़र का थर्मोस्टैट बदला", 650, "received"],
      ["मेहता जी", "रसोई में सॉकेट लगाया", 400, "pending"],
      ["यादव जी", "इन्वर्टर की वायरिंग ठीक की", 800, "received"],
      ["राव जी", "ट्यूबलाइट लगाई", 250, "pending"],
      ["नायर जी", "डोरबेल लगाई", 300, "received"],
      ["शर्मा जी", "पंखे का रेगुलेटर बदला", 300, "received"],
    ]);
    expect(jobs.slice(0, 6).map((j) => j.at.slice(0, 10))).toEqual([
      "2026-11-25",
      "2026-11-25",
      "2026-11-24",
      "2026-11-22",
      "2026-11-22",
      "2026-11-12",
    ]);
    expect(jobs[0].work.en).toBe("Replaced the geyser thermostat");
    expect(jobs.every((j) => j.status === "completed" && j.vehicle === null)).toBe(true);
  });

  it("lists the shop's seven open jobs first, 141 to 135", async () => {
    await loginAs("raju");
    const { jobs } = await api.jobs();
    const open = jobs.filter((j) => j.status !== "completed");
    expect(
      open.map((j) => [
        j.number,
        j.customer_hi,
        j.vehicle_hi,
        j.assignee_hi,
        j.due,
        j.status,
        j.overdue,
      ]),
    ).toEqual([
      [141, "शर्मा जी", "स्विफ्ट", "राजू", "2026-11-27", "new", false],
      [140, "शर्मा जी", "वैगनआर", "सलीम", "2026-11-26", "in_progress", false],
      [139, "खान साहब", "स्प्लेंडर", "दीपक", "2026-11-25", "waiting_parts", true],
      [138, "अय्यर जी", "आई20", "राजू", "2026-11-27", "waiting_parts", false],
      [137, "जोशी जी", "पल्सर", "सलीम", "2026-11-29", "waiting_parts", false],
      [136, "पटेल जी", "ऑल्टो", "दीपक", "2026-11-24", "in_progress", true],
      [135, "सिंह जी", "बोलेरो", "राजू", "2026-11-26", "in_progress", false],
    ]);
    expect(jobs.slice(0, 7)).toEqual(open);
    expect(open[0]).toMatchObject({
      customer: "Sharma ji",
      vehicle: "Swift",
      plate_last4: "1234",
      total: 0,
    });
  });

  it("opens job 141 as seeded, and a solo job with its place", async () => {
    await loginAs("raju");
    const detail = await api.job(141);
    expect(detail.job).toMatchObject({
      number: 141,
      status: "new",
      complaint: "Noise from the brakes",
      complaint_t: { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" },
    });
    expect(detail.timeline).toEqual([]);
    expect(detail.changes).toEqual([]);

    await loginAs("imran");
    const { jobs } = await api.jobs();
    const gupta = await api.job(jobs[0].id);
    expect(gupta.job).toMatchObject({ place: "Shop", place_hi: "दुकान" });
    expect(gupta.timeline[0].text).toEqual({
      hi: "गुप्ता जी की दुकान पर गीज़र का थर्मोस्टैट बदला, साढ़े छह सौ रुपये लिए।",
      en: "Replaced the geyser thermostat at Gupta ji’s shop. Took 650 rupees.",
    });
    expect(gupta.timeline[0]).toMatchObject({ author: "Imran", author_hi: "इमरान", amount: 650 });
  });

  it("a timeline row carries the diagnosis in both scripts", async () => {
    await loginAs("deepak");
    const row = (await api.job(136)).timeline[0];
    expect(row.diagnosis_t).toEqual({ hi: "गैस लीक मिली", en: "Found a gas leak" });
    expect(row.transcript_t).toBeNull();
  });

  it("answers 404 for another shop's job and 400 for a bad id", async () => {
    await loginAs("imran");
    expect((await failure(api.job(141))).code).toBe("not_found");
    expect((await failure(api.job("abc"))).code).toBe("bad_request");
  });

  it("shows a cost request waiting on job 139", async () => {
    await loginAs("deepak");
    const detail = await api.job(139);
    expect(detail.timeline[0]).toMatchObject({
      kind: "cost_request",
      work: { hi: "चेन सेट चाहिए", en: "Needs a chain set" },
      amount: 1800,
      amount_kind: "estimate",
      decision: null,
    });
  });
});

describe("say: limits and errors", () => {
  beforeEach(() => loginAs("imran"));

  it("answers 'not heard' for empty text", async () => {
    const r = await type("   ");
    expect(r.card).toEqual({ kind: "error", retry: false, doubt: false });
    expect(r.reply).toEqual({
      hi: "आवाज़ नहीं आई, फ़ोन मुँह के पास लाकर बोलिए।",
      en: "Nothing heard. Hold the phone closer.",
    });
  });

  it("answers 'not understood' for words it cannot use", async () => {
    const r = await type("kuch bhi");
    expect(r.intent).toBe("unknown");
    expect(r.card).toEqual({ kind: "error", retry: false, doubt: false });
    expect(r.reply).toEqual({
      hi: "समझ नहीं आया, दोबारा बोलिए।",
      en: "Not understood. Nothing was saved.",
    });
    expect((await api.jobs()).jobs).toHaveLength(9);
  });

  it("caps text at 300 characters", async () => {
    const error = await failure(type("क".repeat(301)));
    expect(error.status).toBe(413);
    expect(error.code).toBe("too_large");
  });

  it("needs a job id on a job page, and a real one", async () => {
    expect((await failure(type("500 rupaye liye", { screen: "job" }))).code).toBe("bad_request");
    expect((await failure(type("500 rupaye liye", { screen: "job", job_id: 141 }))).code).toBe(
      "not_found",
    );
  });

  it("answers 'no microphone here' for a recording", async () => {
    const r = await api.say({ screen: "jobs", source: "voice", audio: new Blob(["x"]) });
    expect(r.reply.en).toBe("No microphone here. Type instead.");
    expect(r.card.kind).toBe("error");
  });

  it("saves once when the same action is retried after a failure", async () => {
    const offline = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const sentence = "Gupta ji ke yahan teen bulb badle, 150 rupaye liye";
    expect((await failure(type(sentence))).code).toBe("network");
    offline.mockReturnValue(true);
    const first = await type(sentence);
    expect(first.card.kind).toBe("saved");
    expect((await api.jobs()).jobs).toHaveLength(10);
  });

  it("keeps the world in localStorage and re-seeds it on a new day", async () => {
    await type("Gupta ji ke yahan teen bulb badle, 150 rupaye liye");
    const stored = JSON.parse(localStorage.getItem(STORE_KEY));
    expect(stored.seedDay).toBe("2026-11-26");
    expect(stored.jobs.filter((j) => j.shop_id === 1)).toHaveLength(10);

    setMockNow(new Date(CANVAS_NOW.getTime() + 24 * 3600 * 1000));
    const { jobs } = await api.jobs();
    expect(jobs).toHaveLength(9);
    expect(jobs[0].at.slice(0, 10)).toBe("2026-11-26");
    expect(JSON.parse(localStorage.getItem(STORE_KEY)).seedDay).toBe("2026-11-27");
  });

  it("keeps a sign-up account, its shop and its work across the daily re-seed", async () => {
    setToken(null);
    const { otp } = await api.signup({ mobile: "9876511111", name: "Javed" });
    const session = await api.signupVerify({ mobile: "9876511111", otp, kind: "solo" });
    setToken(session.token);
    await type("Tiwari ji ke yahan teen bulb badle, 150 rupaye liye");
    // Someone who joined the seeded team, and a sign-up still waiting for its OTP.
    const joiner = await api.signup({ mobile: "9876522222", name: "Asha" });
    const joined = await api.signupVerify({
      mobile: "9876522222",
      otp: joiner.otp,
      kind: "team",
      team_code: MEENA_TEAM_CODE,
    });
    const waiting = await api.signup({ mobile: "9876533333", name: "Bala" });

    setMockNow(new Date(CANVAS_NOW.getTime() + 24 * 3600 * 1000));
    // The same session still works, and the work is still there.
    const { jobs } = await api.jobs();
    expect(jobs.map((j) => [j.customer, j.total, j.at])).toEqual([
      ["Tiwari ji", 150, CANVAS_NOW.toISOString()],
    ]);
    expect((await api.me()).shop).toMatchObject({ id: session.shop.id, name: "Javed" });
    expect(JSON.parse(localStorage.getItem(STORE_KEY)).seedDay).toBe("2026-11-27");
    // The next job does not take the number or the id of the kept one.
    const next = await type("Tiwari ji ke yahan pankha lagaya, 200 rupaye liye");
    expect(next.card.job.number).toBe(2);
    expect(next.card.job.id).not.toBe(jobs[0].id);
    expect((await api.jobs()).jobs).toHaveLength(2);

    // Logging in again works, for both; the seeded shops are the demo again.
    setToken(null);
    expect((await api.login({ mobile: "9876511111", otp })).user.name).toBe("Javed");
    setToken(joined.token);
    expect((await api.me()).shop.name).toBe("Meena Service Centre");
    expect((await api.jobs()).jobs).toHaveLength(14);
    setToken(null);
    const late = await api.signupVerify({ mobile: "9876533333", otp: waiting.otp, kind: "solo" });
    expect(late.user.id).toBeGreaterThan(joined.user.id);
    await loginAs("imran");
    expect((await api.jobs()).jobs).toHaveLength(9);
  });

  it("answers 401 no_session when the session's user is gone", async () => {
    setToken(null);
    const { otp } = await api.signup({ mobile: "9876511111", name: "Javed" });
    const session = await api.signupVerify({ mobile: "9876511111", otp, kind: "solo" });
    const seeded = await loginAs("imran");
    // The reset from the console starts the world again: sign-up accounts go, seeded logins stay.
    window.kkMockReset();
    expect((await api.me()).user.name).toBe("Imran");
    setToken(session.token);
    for (const call of [api.me(), api.jobs(), type("Tiwari ji ke yahan bulb badla"), api.undo()]) {
      const error = await failure(call);
      expect(error).toMatchObject({ code: "no_session", status: 401 });
    }
    setToken(seeded.token);
    expect((await api.jobs()).jobs).toHaveLength(9);
  });

  it("a seed just after India midnight keeps today's work on today", async () => {
    // 00:00:04 on 28 Nov in India.
    freshWorld(new Date("2026-11-27T18:30:04Z"));
    await loginAs("meena");
    const { jobs } = await api.jobs();
    const today = jobs.filter((j) => j.completed_at && istDay(j.completed_at) === "2026-11-28");
    expect(today.map((j) => j.number).sort()).toEqual([133, 134]);
    for (const j of jobs)
      expect(Date.parse(j.at)).toBeLessThanOrEqual(Date.parse("2026-11-27T18:30:04Z"));
    const asked = await type("Aaj kya hua?");
    expect(asked.reply.en).toContain("2 completed today");
  });

  it("puts window.kkMockReset in place", async () => {
    await type("Gupta ji ke yahan teen bulb badle, 150 rupaye liye");
    expect(window.kkMockReset()).toEqual(expect.any(String));
    expect((await api.jobs()).jobs).toHaveLength(9);
  });
});

describe("summary", () => {
  it("manager: the four tiles, the jobs to confirm and the load per technician", async () => {
    await loginAs("meena");
    const s = await api.summary();
    expect(s.kind).toBe("manager");
    expect(s.counts).toEqual({ open: 7, overdue: 2, waiting_parts: 3, to_confirm: 2 });
    expect(s.to_confirm.map((j) => [j.number, j.customer, j.vehicle, j.total])).toEqual([
      [134, "Thomas ji", "Access", 650],
      [133, "Dubey ji", "Dzire", 2200],
    ]);
    expect(s.by_technician).toMatchObject([
      { id: 3, name: "Raju", name_hi: "राजू", open: 3, done_today: 0 },
      { id: 4, name: "Salim", name_hi: "सलीम", open: 2, done_today: 1 },
      { id: 5, name: "Deepak", name_hi: "दीपक", open: 2, done_today: 1 },
    ]);
  });

  it("solo: the canvas figures, and the sums agree", async () => {
    await loginAs("imran");
    const s = await api.summary();
    expect(s).toMatchObject({
      kind: "solo",
      month: "2026-11",
      received: 3300,
      pending: 650,
      jobs: 8,
    });
    expect(s.weeks).toEqual([
      { from: "2026-11-02", to: "2026-11-08", earned: 1250 },
      { from: "2026-11-09", to: "2026-11-15", earned: 300 },
      { from: "2026-11-16", to: "2026-11-22", earned: 550 },
      { from: "2026-11-23", to: "2026-11-29", earned: 1850 },
    ]);
    expect(s.pending_jobs.map((j) => [j.customer_hi, j.total])).toEqual([
      ["मेहता जी", 400],
      ["राव जी", 250],
    ]);
    const { jobs } = await api.jobs();
    const inWindow = jobs.filter((j) => j.at.slice(0, 10) >= "2026-11-02");
    expect(inWindow).toHaveLength(s.jobs);
    expect(inWindow.reduce((sum, j) => sum + j.total, 0)).toBe(s.received + s.pending);
  });

  // The seed is relative to its day, so the same nine jobs fall into other months and weeks.
  it.each([
    ["2026-11-23T03:00:00Z", "2026-11", 3300, 650, 8],
    ["2026-11-28T12:00:00Z", "2026-11", 3300, 650, 8],
    ["2026-11-29T17:00:00Z", "2026-11", 3300, 650, 8],
    // 2 Dec: only the two jobs of 1 Dec are December's; the rest is November's money.
    ["2026-12-02T08:00:00Z", "2026-12", 650, 400, 2],
    // 1 Jan, early morning: nothing was finished this month yet.
    ["2027-01-01T00:10:00Z", "2027-01", 0, 0, 0],
  ])(
    "solo: the tiles are the labelled month, the bars the last four weeks (%s)",
    async (...row) => {
      const [at, month, received, pending, count] = row;
      freshWorld(new Date(at));
      await loginAs("imran");
      const s = await api.summary();
      expect(s).toMatchObject({ month, received, pending, jobs: count });

      // The same sums, worked out from the jobs list.
      const { jobs } = await api.jobs();
      const total = (list) => list.reduce((sum, j) => sum + j.total, 0);
      const ofMonth = jobs.filter((j) => istDay(j.completed_at).slice(0, 7) === s.month);
      expect(ofMonth).toHaveLength(s.jobs);
      expect(total(ofMonth)).toBe(s.received + s.pending);
      expect(total(ofMonth.filter((j) => j.payment === "received"))).toBe(s.received);

      // The bars: four Monday to Sunday weeks ending with this one, whatever the month.
      expect(s.weeks).toHaveLength(4);
      const today = istDay(new Date(at));
      expect(s.weeks[3].from <= today && today <= s.weeks[3].to).toBe(true);
      for (const week of s.weeks) {
        expect(new Date(`${week.from}T00:00:00Z`).getUTCDay()).toBe(1);
        expect(new Date(`${week.to}T00:00:00Z`).getUTCDay()).toBe(0);
        const inWeek = jobs.filter((j) => {
          const day = istDay(j.completed_at);
          return day >= week.from && day <= week.to;
        });
        expect(week.earned).toBe(total(inWeek));
      }
      expect(total(jobs.filter((j) => istDay(j.completed_at) >= s.weeks[0].from))).toBe(3950);

      // Money owed stays on the list across the 1st, with its button.
      expect(s.pending_jobs.map((j) => [j.customer_hi, j.total])).toEqual([
        ["मेहता जी", 400],
        ["राव जी", 250],
      ]);
      const manager = await loginAs("meena").then(() => api.summary());
      expect(manager.counts).toEqual({ open: 7, overdue: 2, waiting_parts: 3, to_confirm: 2 });
    },
  );
});

describe("tap actions", () => {
  it("confirmJob: the manager's OK on one job, and the refusals", async () => {
    await loginAs("raju");
    const refused = await api.confirmJob(133);
    expect(refused.card).toEqual({ kind: "error", retry: false, doubt: true });
    expect(refused.reply.en).toBe("Only the manager can do this.");

    await loginAs("meena");
    const ok = await api.confirmJob(133);
    expect(ok.intent).toBe("confirm_jobs");
    expect(ok.transcript).toBeNull();
    expect(ok.reply).toEqual({ hi: "1 जॉब पक्का हो गया।", en: "1 job confirmed." });
    expect(ok.card).toMatchObject({ kind: "done", can_undo: true, count: 1 });
    const detail = await api.job(133);
    expect(detail.job).toMatchObject({
      confirmed: true,
      confirmed_by: "Meena",
      confirmed_by_hi: "मीना",
      complaint_t: { hi: "एसी ठंडा नहीं करता", en: "AC is not cooling" },
    });
    expect(detail.job.confirmed_at).toBe(CANVAS_NOW.toISOString());
    expect(detail.timeline[0].text.en).toBe(
      "Dubey ji’s Dzire: refilled the AC gas, 2,200 rupees, car handed over.",
    );

    const again = await api.confirmJob(133);
    expect(again.reply.en).toBe("Nothing is waiting.");
    expect((await failure(api.confirmJob(999))).code).toBe("not_found");
  });

  it("markPaid: refuses a job that is already paid", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const r = await api.markPaid(jobs[0].id);
    expect(r.card.kind).toBe("error");
    expect(r.reply.en).toBe("Nothing to change.");
  });

  it("editJob: a name typed in Latin is shown as typed, and can be undone", async () => {
    await loginAs("raju");
    const r = await api.editJob(141, { field: "customer", value: "Sharmaa ji" });
    expect(r.intent).toBe("correct");
    expect(r.card).toMatchObject({ kind: "saved", can_undo: true });
    expect(r.card.job).toMatchObject({ customer: "Sharmaa ji", customer_hi: "Sharmaa ji" });
    expect(r.reply.en).toBe(
      "Job 141 (Sharma ji, Swift): customer changed from Sharma ji to Sharmaa ji.",
    );
    const detail = await api.job(141);
    expect(detail.changes[0]).toMatchObject({
      field: "customer",
      old_value: "Sharma ji",
      new_value: "Sharmaa ji",
      by: "Raju",
      by_hi: "राजू",
    });

    await api.undo();
    const back = await api.job(141);
    expect(back.job).toMatchObject({ customer: "Sharma ji", customer_hi: "शर्मा जी" });
    expect(back.changes).toEqual([]);
  });

  it("editJob: a name typed in Devanagari, a complaint, and the errors", async () => {
    await loginAs("raju");
    const named = await api.editJob(141, { field: "customer", value: "वर्मा जी" });
    expect(named.card.job).toMatchObject({ customer: "Verma ji", customer_hi: "वर्मा जी" });

    const complaint = await api.editJob(141, { field: "complaint", value: "Brake fail" });
    expect(complaint.card.kind).toBe("saved");
    expect((await api.job(141)).job.complaint_t).toEqual({ hi: "Brake fail", en: "Brake fail" });

    const same = await api.editJob(141, { field: "complaint", value: "Brake fail" });
    expect(same.reply.en).toBe("Nothing to change.");
    expect((await failure(api.editJob(141, { field: "customer", value: "  " }))).code).toBe(
      "bad_request",
    );
    expect((await failure(api.editJob(141, { field: "colour", value: "red" }))).code).toBe(
      "bad_request",
    );
    expect((await failure(api.editJob(999, { field: "customer", value: "X" }))).code).toBe(
      "not_found",
    );
    const noAmount = await api.editJob(141, { field: "amount", value: "1200" });
    expect(noAmount.reply.en).toBe("Nothing to change.");
  });

  it("decide: the manager answers a cost request", async () => {
    await loginAs("deepak");
    const request = (await api.job(139)).timeline[0];
    const refused = await api.decide(request.id, { decision: "yes" });
    expect(refused.reply.en).toBe("Only the manager can do this.");

    await loginAs("meena");
    const no = await api.decide(request.id, { decision: "no", reason: "wrong_amount" });
    expect(no.card).toEqual({ kind: "done", can_undo: false });
    expect((await api.job(139)).timeline[0]).toMatchObject({
      decision: "no",
      reason: "wrong_amount",
      decided_by: "Meena",
      decided_by_hi: "मीना",
    });
    const yes = await api.decide(request.id, { decision: "yes" });
    expect(yes.reply.en).toBe("Cost approved: ₹1,800.");
    expect((await api.job(139)).timeline[0]).toMatchObject({ decision: "yes", reason: null });

    expect((await failure(api.decide(request.id, { decision: "maybe" }))).code).toBe("bad_request");
    expect((await failure(api.decide(99999, { decision: "yes" }))).code).toBe("not_found");
  });
});

describe("my work and the public page", () => {
  it("lists Raju's finished work with stamps, and the passport hides customers and prices", async () => {
    await loginAs("raju");
    const work = await api.myWork();
    expect(
      work.rows.map((r) => [r.at.slice(0, 10), r.customer_hi, r.vehicle_hi, r.work.hi, r.stamp]),
    ).toEqual([
      ["2026-11-25", "सिंह जी", "बोलेरो", "क्लच केबल बदली", "employer"],
      ["2026-11-19", "अय्यर जी", "आई20", "ब्रेक ऑयल बदला", "employer"],
      ["2026-11-03", "शर्मा जी", "स्विफ्ट", "क्लच प्लेट बदली", "employer"],
    ]);
    expect(work.passport_url).toBe(`/p/${work.passport_token}`);

    setToken(null);
    const page = await api.passport(work.passport_token);
    expect(page).toMatchObject({
      name: "Raju",
      name_hi: "राजू",
      trade: { hi: "गाड़ी मैकेनिक", en: "Vehicle technician" },
      count: 3,
    });
    expect(Object.keys(page.rows[0]).sort()).toEqual(["at", "stamp", "work"]);
    expect(JSON.stringify(page)).not.toMatch(/Sharma|शर्मा|4200|Swift/);
    expect((await failure(api.passport("nope"))).code).toBe("not_found");
  });
});

describe("sign-up", () => {
  it("solo: a test OTP, then a new empty shop", async () => {
    const { otp } = await api.signup({ mobile: "98765 43210", name: "जावेद" });
    expect(otp).toMatch(/^\d{6}$/);
    expect(
      (await failure(api.signupVerify({ mobile: "9876543210", otp: "000000", kind: "solo" }))).code,
    ).toBe("bad_login");
    const session = await api.signupVerify({ mobile: "9876543210", otp, kind: "solo" });
    expect(session.user).toMatchObject({ name: "जावेद", name_hi: "जावेद", role: "solo" });
    expect(session.shop.kind).toBe("solo");
    setToken(session.token);
    expect((await api.jobs()).jobs).toEqual([]);
    const s = await api.summary();
    expect(s).toMatchObject({ kind: "solo", received: 0, pending: 0, jobs: 0 });
    // The new number can log in again later.
    expect((await api.login({ mobile: "9876543210", otp })).user.name).toBe("जावेद");
  });

  it("team: a valid code joins Meena's shop, an unknown one is 404", async () => {
    const { otp } = await api.signup({ mobile: "9876500000", name: "Javed" });
    const wrong = await failure(
      api.signupVerify({ mobile: "9876500000", otp, kind: "team", team_code: "NOPE99" }),
    );
    expect(wrong.status).toBe(404);
    expect(wrong.code).toBe("bad_team_code");
    const session = await api.signupVerify({
      mobile: "9876500000",
      otp,
      kind: "team",
      team_code: MEENA_TEAM_CODE.toLowerCase(),
    });
    expect(session.user).toMatchObject({ name: "Javed", name_hi: "Javed", role: "technician" });
    expect(session.shop).toMatchObject({ id: 2, kind: "team" });
    setToken(session.token);
    expect((await api.jobs()).jobs.filter((j) => j.status !== "completed")).toHaveLength(7);
  });

  it("team with no code starts a new team with its own code", async () => {
    const { otp } = await api.signup({ mobile: "9876511111", name: "Anita" });
    const session = await api.signupVerify({ mobile: "9876511111", otp, kind: "team" });
    expect(session.user.role).toBe("manager");
    expect(session.shop.team_code).toMatch(/^[A-Z0-9]{6}$/);
  });

  it("refuses a bad number, an empty name and a number already in use", async () => {
    expect((await failure(api.signup({ mobile: "12345", name: "A" }))).code).toBe("bad_request");
    expect((await failure(api.signup({ mobile: "9876511111", name: " " }))).code).toBe(
      "bad_request",
    );
    const taken = await failure(api.signup({ mobile: "9000000001", name: "A" }));
    expect(taken.code).toBe("mobile_taken");
    expect(taken.status).toBe(409);
  });
});

// ---- Added for the redesign: hisaab, the chat, a customer, merge, export, receipts --------------

describe("features by role", () => {
  it("everyone but a technician has the accounts and the chat", async () => {
    const imran = await loginAs("imran");
    expect(imran.features).toEqual(expect.arrayContaining(["hisaab", "chat"]));
    const meena = await loginAs("meena");
    expect(meena.features).toEqual(expect.arrayContaining(["hisaab", "chat"]));
    const raju = await loginAs("raju");
    expect(raju.features).not.toContain("hisaab");
    expect(raju.features).not.toContain("chat");
    expect(raju.features).toContain("my_work");
    expect((await api.me()).features).toEqual(raju.features);
    expect((await api.health()).features).toEqual(expect.arrayContaining(["hisaab", "chat"]));
  });
});

describe("job summaries and details carry the added fields", () => {
  it("a received job is paid in full, a pending one is not, whatever the due says", async () => {
    await loginAs("imran");
    const { jobs } = await api.jobs();
    const received = jobs.find((j) => j.payment === "received");
    const pending = jobs.find((j) => j.payment === "pending");
    expect(received).toMatchObject({ paid: received.total, advance: 0, due_amount: 0 });
    expect(pending).toMatchObject({ paid: 0, due_amount: pending.total, visit_time: null });
    expect(typeof received.customer_id).toBe("number");
  });

  it("a team job has neighbours by number, earlier visits and a visit number", async () => {
    await loginAs("meena");
    const detail = await api.job(126);
    expect(detail.neighbors).toEqual({ prev_id: 124, next_id: 129 });
    expect(detail.job.visit_number).toBe(2);
    expect(detail.earlier.map((e) => e.number)).toEqual([120]);
    expect(detail.earlier[0]).toEqual({
      id: 120,
      number: 120,
      at: expect.any(String),
      work: "Serviced",
      amount: 2100,
    });
    expect(detail.items).toEqual([]);
    const first = await api.job(120);
    expect(first.neighbors.prev_id).toBeNull();
    expect(first.earlier).toEqual([]);
  });

  it("a solo job has no vehicle: no visit number, no earlier visits", async () => {
    await loginAs("imran");
    const detail = await api.job(1);
    expect(detail.job.visit_number).toBeNull();
    expect(detail.earlier).toEqual([]);
    expect(detail.neighbors).toEqual({ prev_id: null, next_id: 2 });
  });

  it("the summary has the tile lists and the line of today; my work has its counts", async () => {
    await loginAs("meena");
    const s = await api.summary();
    expect(s.tiles.open).toHaveLength(7);
    expect(s.tiles.overdue.map((j) => j.number).sort()).toEqual([136, 139]);
    expect(s.tiles.awaiting_ok.map((j) => j.number)).toEqual([134, 133]);
    expect(s.today).toMatchObject({ open: 7, waiting_parts: 3, completed_today: 2 });
    expect(s.today.line.en).toBe("7 open, 3 waiting for parts, 2 completed today.");
    await loginAs("raju");
    const work = await api.myWork();
    expect(work.count).toBe(work.rows.length);
    expect(work.counts.employer + work.counts.self).toBe(work.count);
    expect(work.counts.since).toBe(work.rows.at(-1).at);
    await loginAs("imran");
    const solo = await api.summary();
    expect(solo.tiles.awaiting_ok).toEqual([]);
    expect(solo.tiles.open).toEqual([]);
  });
});

describe("receipts", () => {
  it("a save has a receipt: saved, ok, what changed, undo then say more", async () => {
    await loginAs("imran");
    const saved = await type("Gupta ji ke yahan pankha lagaya, 500 rupaye mile");
    const r = saved.receipt;
    expect(r).toMatchObject({ status: "saved", ok: true, saved: true, reason: null, warnings: [] });
    expect(r.created).toHaveLength(1);
    expect(r.changes.map((c) => c.field)).toContain("amount");
    expect(r.next.map((n) => n.action)).toEqual(["undo", "say"]);
    expect(r.job.id).toBe(saved.card.job.id);
  });

  it("a refusal has a reason code and a next step; a choice has one per row", async () => {
    await loginAs("raju");
    const refused = await api.confirmAll();
    expect(refused.receipt).toMatchObject({
      status: "failed",
      ok: false,
      saved: false,
      reason: { code: "not_allowed" },
    });
    expect(refused.receipt.next.map((n) => n.action)).toEqual(["ask_manager"]);
    const unclear = await type("hello there");
    expect(unclear.receipt.reason.code).toBe("not_understood");
  });

  it("an answer lists the jobs it can open; a done card can be undone", async () => {
    await loginAs("meena");
    const count = await type("kitne job late hain");
    expect(count.receipt.status).toBe("answered");
    expect(count.receipt.next.every((n) => n.action === "open_job")).toBe(true);
    expect(count.receipt.next.length).toBeGreaterThan(0);
    const done = await api.confirmAll();
    expect(done.receipt).toMatchObject({ status: "done", ok: true });
    expect(done.receipt.next.map((n) => n.action)).toEqual(["undo"]);
  });
});

describe("hisaab", () => {
  it("answers the month, the last month, the pending money and the people (a solo worker's customers)", async () => {
    await loginAs("imran");
    const h = await api.hisaab();
    expect(h.month).toBe("2026-11");
    expect(h.earned).toMatchObject({ value: 3950, jobs: 8, average: 494, last_month: 800 });
    expect(h.spent).toEqual({ value: 0, kept: 3950 });
    expect(h.pending).toEqual({ value: 650, jobs: 2 });
    expect(h.months.map((m) => m.month)).toEqual(["2026-10", "2026-11"]);
    expect(h.work_types.at(-1).type).toBe("other");
    expect(h.work_types.length).toBeLessThanOrEqual(5);
    expect(h.people.kind).toBe("customers");
    expect(h.people.rows).toHaveLength(3);
    expect(h.people.rows[0].jobs).toBeGreaterThanOrEqual(h.people.rows[1].jobs);
  });

  it("a past month: its own figures, today's pending money, months before the first job left out", async () => {
    await loginAs("imran");
    const h = await api.hisaab({ month: "2026-10" });
    expect(h.earned).toMatchObject({ value: 800, jobs: 1, average: 800, last_month: 0 });
    expect(h.pending.jobs).toBe(2);
    expect(h.months.map((m) => m.month)).toEqual(["2026-10"]);
    const none = await api.hisaab({ month: "2026-09" });
    expect(none.earned).toMatchObject({ value: 0, jobs: 0, average: null });
    expect(none.months).toEqual([]);
  });

  it("a team's people are its technicians", async () => {
    await loginAs("meena");
    const h = await api.hisaab();
    expect(h.people.kind).toBe("technicians");
    expect(h.people.rows.map((r) => r.name)).toEqual(["Raju", "Salim", "Deepak"]);
    expect(h.people.rows[0]).toMatchObject({ id: 3, jobs: 3, value: 5700 });
  });

  it("refuses a future or malformed month, and a technician", async () => {
    await loginAs("imran");
    expect((await failure(api.hisaab({ month: "2026-12" }))).code).toBe("bad_request");
    expect((await failure(api.hisaab({ month: "2026-13" }))).code).toBe("bad_request");
    expect((await failure(api.hisaab({ month: "nov" }))).code).toBe("bad_request");
    await loginAs("raju");
    expect((await failure(api.hisaab())).code).toBe("not_allowed");
  });
});

describe("the chat", () => {
  beforeEach(async () => {
    await loginAs("imran");
  });

  it("starts empty", async () => {
    expect(await api.chat()).toEqual({ messages: [] });
  });

  it("'kitna kamaya' answers the figures of last month, and both lines are kept", async () => {
    const answer = await api.ask({ text: "Pichhle mahine kitna kamaya?" });
    expect(answer.result).toMatchObject({
      kind: "figures",
      period: { from: "2026-10-01", to: "2026-10-31", label_en: "October" },
      jobs: 1,
    });
    expect(answer.result.figures.map((f) => [f.measure, f.value])).toEqual([
      ["earned", 800],
      ["spent", 0],
      ["kept", 800],
    ]);
    expect(answer.reply.en).toBe("October: earned ₹800 from 1 job.");
    const { messages } = await api.chat();
    expect(messages.map((m) => m.role)).toEqual(["user", "app"]);
    expect(messages[0]).toMatchObject({
      text: "Pichhle mahine kitna kamaya?",
      reply: null,
      result: null,
    });
    expect(messages[1].text).toBe(answer.reply.en);
    expect(messages[1].result.kind).toBe("figures");
  });

  it("'which work' is a table and 'each month' is a series", async () => {
    const table = await api.ask({ text: "Which work earned the most?" });
    expect(table.result.kind).toBe("table");
    expect(table.result.rows[0]).toEqual({ label: "Wiring", jobs: 1, value: 800 });
    const series = await api.ask({ text: "Har mahine kitna?" });
    expect(series.result).toMatchObject({
      kind: "series",
      unit: "month",
      measures: ["earned", "spent"],
    });
    expect(series.result.rows.map((r) => r.label)).toEqual(["Oct", "Nov"]);
  });

  it("anything else is a line with no result", async () => {
    const answer = await api.ask({ text: "Weather today?" });
    expect(answer.result).toBeNull();
    expect(answer.reply.en).toBe(
      "That information is unavailable here. Try: how much did I earn last month?",
    );
    expect((await api.chat()).messages).toHaveLength(2);
  });

  it("keeps the last 50 messages, oldest first", async () => {
    for (let i = 0; i < 30; i += 1) await api.ask({ text: `question ${i}` });
    const { messages } = await api.chat();
    expect(messages).toHaveLength(50);
    expect(messages[0].id).toBeLessThan(messages[49].id);
    expect(messages[49].role).toBe("app");
  });

  it("is one's own: another account's chat is empty", async () => {
    await api.ask({ text: "kitna kamaya" });
    await loginAs("meena");
    expect(await api.chat()).toEqual({ messages: [] });
  });

  it("clear empties the list", async () => {
    await api.ask({ text: "kitna kamaya" });
    expect(await api.clearChat()).toBeNull();
    expect(await api.chat()).toEqual({ messages: [] });
  });

  it("a recording gets the no-mic line and is not kept", async () => {
    const answer = await api.ask({ audio: new Blob(["x"], { type: "audio/webm" }) });
    expect(answer.reply.en).toBe("No microphone here. Type instead.");
    expect(answer.result).toBeNull();
    expect((await api.chat()).messages).toEqual([]);
  });

  it("refuses an empty question, one over 300 characters, and both text and audio", async () => {
    expect((await failure(api.ask({ text: "   " }))).code).toBe("bad_request");
    expect((await failure(api.ask({ text: "a".repeat(301) }))).code).toBe("too_large");
    expect((await failure(api.ask({}))).code).toBe("bad_request");
    expect(
      (await failure(api.ask({ text: "x", audio: new Blob(["x"], { type: "audio/webm" }) }))).code,
    ).toBe("bad_request");
  });

  it("is once-only: the same client_id answers the stored answer and adds nothing", async () => {
    const first = await api.ask({ text: "kitna kamaya", client_id: "ask-1" });
    const again = await api.ask({ text: "kitna kamaya", client_id: "ask-1" });
    expect(again).toEqual(first);
    expect((await api.chat()).messages).toHaveLength(2);
  });

  it("is for a solo worker and a manager only", async () => {
    await loginAs("raju");
    expect((await failure(api.chat())).code).toBe("not_allowed");
    expect((await failure(api.ask({ text: "kitna kamaya" }))).code).toBe("not_allowed");
    expect((await failure(api.clearChat())).code).toBe("not_allowed");
    await loginAs("meena");
    expect((await api.ask({ text: "kitna kamaya" })).result.kind).toBe("figures");
  });
});

describe("a customer's page", () => {
  it("has the customer, the jobs, the stats and the latest job in full", async () => {
    await loginAs("imran");
    const page = await api.customer(1);
    expect(page.customer).toMatchObject({
      id: 1,
      name: "Sharma ji",
      name_hi: "शर्मा जी",
      place: "Sector 12",
      place_hi: "सेक्टर 12",
      phone: null,
    });
    expect(page.customer.since).toEqual(expect.any(String));
    expect(page.jobs.map((j) => j.number)).toEqual([4, 1]);
    expect(page.stats).toEqual({ jobs: 2, earned: 1100, paid: 1100, pending: 0 });
    expect(page.latest.job.id).toBe(page.jobs[0].id);
    expect(page.latest.timeline.length).toBeGreaterThan(0);
  });

  it("a team's customer, pending money counted from the jobs", async () => {
    await loginAs("meena");
    const page = await api.customer(8);
    expect(page.jobs.every((j) => j.customer_id === 8)).toBe(true);
    expect(page.stats.jobs).toBe(page.jobs.length);
    expect(page.stats.pending).toBe(page.jobs.reduce((sum, j) => sum + j.due_amount, 0));
  });

  it("a foreign or unknown customer is not found; a technician may read one", async () => {
    await loginAs("imran");
    expect((await failure(api.customer(8))).code).toBe("not_found");
    expect((await failure(api.customer(999))).code).toBe("not_found");
    expect((await failure(api.customer("x"))).code).toBe("bad_request");
    await loginAs("raju");
    expect((await api.customer(8)).customer.name).toBe("Sharma ji");
  });
});

describe("merging customers", () => {
  it("moves the jobs to the other customer and removes the first", async () => {
    await loginAs("imran");
    const before = (await api.customer(6)).jobs.length;
    const into = (await api.customer(7)).jobs.length;
    expect(await api.mergeCustomer(6, { into: 7 })).toEqual({ merged: true, into: 7 });
    expect((await failure(api.customer(6))).code).toBe("not_found");
    const merged = await api.customer(7);
    expect(merged.jobs).toHaveLength(before + into);
    expect((await api.jobs()).jobs.filter((j) => j.customer_id === 6)).toEqual([]);
  });

  it("accepts a numeric string for into, as the live adapter does", async () => {
    await loginAs("imran");
    expect(await api.mergeCustomer(6, { into: String(7) })).toEqual({ merged: true, into: 7 });
  });

  it("the same, a foreign or an unknown id is not found; a bad body is a bad request", async () => {
    await loginAs("imran");
    expect((await failure(api.mergeCustomer(6, { into: 6 }))).code).toBe("not_found");
    expect((await failure(api.mergeCustomer(6, { into: 8 }))).code).toBe("not_found");
    expect((await failure(api.mergeCustomer(999, { into: 6 }))).code).toBe("not_found");
    expect((await failure(api.mergeCustomer(6, { into: "x" }))).code).toBe("bad_request");
  });

  it("a technician is not allowed", async () => {
    await loginAs("raju");
    expect((await failure(api.mergeCustomer(8, { into: 9 }))).code).toBe("not_allowed");
  });
});

describe("profile", () => {
  it("is read, saved in part, and keeps the mobile", async () => {
    await loginAs("imran");
    const first = await api.profile();
    expect(first.mobile).toBe("9000000001");
    expect(first.areas).toBe("");
    const saved = await api.saveProfile({
      areas: "Rohini",
      profession: "Electrician",
      photo: "data:image/jpeg;base64,AA",
    });
    expect(saved).toMatchObject({ name: "Imran", areas: "Rohini", profession: "Electrician" });
    expect((await api.saveProfile({ expertise: "Wiring" })).areas).toBe("Rohini");
    expect((await failure(api.saveProfile({ name: " " }))).code).toBe("bad_request");
  });
});

describe("export", () => {
  it("is the shop's PDF: Billed, My cost and Profit columns and a row per job", async () => {
    await loginAs("imran");
    const { filename, blob } = await api.exportJobs();
    expect(filename).toBe("kaamkosh-jobs.pdf");
    expect(blob.type).toBe("application/pdf");
    const text = await blob.text();
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    for (const word of ["(Job)", "(Billed)", "(My cost)", "(Profit)", "(Gupta ji)"])
      expect(text).toContain(word);
  });

  it("a technician may not export (the real API refuses too)", async () => {
    await loginAs("raju");
    expect((await failure(api.exportJobs())).code).toBe("not_allowed");
  });
});

describe("held sentences", () => {
  it("the mock holds nothing", async () => {
    await loginAs("raju");
    expect((await failure(api.commitHeld("0f8fad5b-d9cb-469f-a165-70867728950e"))).code).toBe(
      "not_found",
    );
    expect((await failure(api.cancelHeld("0f8fad5b-d9cb-469f-a165-70867728950e"))).code).toBe(
      "not_found",
    );
  });
});
