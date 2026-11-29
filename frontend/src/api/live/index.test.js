import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../errors.js";
import { liveAdapter, NO_ANSWER_HERE } from "./index.js";
import { SAVED_TITLE } from "./normalize.js";
import {
  ASK,
  answer,
  FEATURES,
  fieldsOf,
  JOB,
  LOGIN_RAJU,
  LOGIN_SONU,
  MODE,
  OPEN_CHAT,
  SAVED,
  stubFetch,
  TIMELINE_ITEM,
} from "./testkit.js";

const TOKEN = "tok-1";
const ID = "3b0c6c0e-7a5b-4f0e-9d53-0d6f1f1f2a11";

afterEach(() => vi.unstubAllGlobals());

/** Run one call against one answer and return what was sent. */
async function sent(name, args = [], reply = answer(200, {}), extra = {}) {
  const fetch = stubFetch(reply);
  const result = await liveAdapter(name, { token: TOKEN, args, clientId: ID, ...extra });
  const [path, init] = fetch.mock.calls[0];
  const json = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
  return { result, path, init, json, calls: fetch.mock.calls };
}

const bearer = (init) => init.headers.Authorization;

describe("the calls without a session", () => {
  it("health: GET /api/health, no token, features in the answer", async () => {
    const { result, path, init } = await sent(
      "health",
      [],
      answer(200, { mode: MODE, version: "0.0.0", features: FEATURES }),
    );
    expect([init.method, path]).toEqual(["GET", "/api/health"]);
    expect(bearer(init)).toBeUndefined();
    expect(init.body).toBeUndefined();
    expect(result).toEqual({ mode: MODE, version: "0.0.0", features: FEATURES });
  });

  it("login: POST /api/login with the number and the OTP, no token", async () => {
    const { result, path, init, json } = await sent(
      "login",
      [{ mobile: "9000000003", otp: "3333" }],
      answer(200, LOGIN_RAJU),
    );
    expect([init.method, path]).toEqual(["POST", "/api/login"]);
    expect(bearer(init)).toBeUndefined();
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(json).toEqual({ mobile: "9000000003", otp: "3333" });
    expect(result.token).toBe(LOGIN_RAJU.token);
    expect(result.shop.team_code).toBeNull();
  });

  it("signup: POST /api/signup with the name and the number", async () => {
    const { result, path, init, json } = await sent(
      "signup",
      [{ mobile: "9111111111", name: "Sonu" }],
      answer(200, { otp: "7085" }),
    );
    expect([init.method, path]).toEqual(["POST", "/api/signup"]);
    expect(bearer(init)).toBeUndefined();
    expect(json).toEqual({ name: "Sonu", mobile: "9111111111" });
    expect(result).toEqual({ otp: "7085" });
  });

  it("signupVerify: sends trade, and no team code when there is none", async () => {
    const { result, path, init, json } = await sent(
      "signupVerify",
      [{ mobile: "9111111111", otp: "7085", kind: "solo", team_code: "", trade: "electrician" }],
      answer(200, LOGIN_SONU),
    );
    expect([init.method, path]).toEqual(["POST", "/api/signup/verify"]);
    expect(bearer(init)).toBeUndefined();
    expect(json).toEqual({
      mobile: "9111111111",
      otp: "7085",
      kind: "solo",
      trade: "electrician",
    });
    expect(result.token).toBe(LOGIN_SONU.token);
  });

  it("signupVerify: a join sends the team code and no trade", async () => {
    const { json } = await sent(
      "signupVerify",
      [{ mobile: "9111111111", otp: "7085", kind: "team", team_code: "2ZGLRB", trade: undefined }],
      answer(200, LOGIN_RAJU),
    );
    expect(json).toEqual({ mobile: "9111111111", otp: "7085", kind: "team", team_code: "2ZGLRB" });
  });

  it("passport: GET /api/passport/:token with the token encoded and no session", async () => {
    const page = { name: "Raju", name_hi: "राजू", trade: null, count: 0, rows: [] };
    const { result, path, init } = await sent("passport", ["a/b?c"], answer(200, page));
    expect([init.method, path]).toEqual(["GET", "/api/passport/a%2Fb%3Fc"]);
    expect(bearer(init)).toBeUndefined();
    expect(result).toEqual(page);
  });
});

describe("the reads", () => {
  it("me: GET /api/me with the Bearer token", async () => {
    const { token: _token, ...me } = LOGIN_RAJU;
    const { result, path, init } = await sent("me", [], answer(200, me));
    expect([init.method, path]).toEqual(["GET", "/api/me"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(result).toEqual(me);
  });

  it("logout: POST /api/logout, no body, and null for its 204", async () => {
    const { result, path, init } = await sent("logout", [], answer(204));
    expect([init.method, path]).toEqual(["POST", "/api/logout"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(init.body).toBeUndefined();
    expect(result).toBeNull();
  });

  it("jobs: GET /api/jobs", async () => {
    const { result, path, init } = await sent("jobs", [], answer(200, { jobs: [JOB] }));
    expect([init.method, path]).toEqual(["GET", "/api/jobs"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(result).toEqual({ jobs: [JOB] });
  });

  it("job: GET /api/jobs/:id, with the cost request's words as the screens read them", async () => {
    const detail = {
      job: { ...JOB, complaint: null, complaint_t: null, place: null, place_hi: null },
      timeline: [{ ...TIMELINE_ITEM, kind: "cost_request", decision: "pending" }],
      changes: [],
    };
    const { result, path, init } = await sent("job", [37], answer(200, detail));
    expect([init.method, path]).toEqual(["GET", "/api/jobs/37"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(result.timeline[0]).toMatchObject({ kind: "cost_request", decision: null });
  });

  it("summary: GET /api/summary", async () => {
    const summary = {
      kind: "manager",
      tiles: { open: [], overdue: [], waiting_parts: [], awaiting_ok: [] },
      today: { open: 0, waiting_parts: 0, completed_today: 0, line: { hi: "", en: "" } },
      counts: { open: 0, overdue: 0, waiting_parts: 0, to_confirm: 0 },
      to_confirm: [],
      by_technician: [],
    };
    const { result, path, init } = await sent("summary", [], answer(200, summary));
    expect([init.method, path]).toEqual(["GET", "/api/summary"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(result).toEqual(summary);
  });

  it("myWork: GET /api/me/work", async () => {
    const work = { count: 0, rows: [], passport_url: "/p/abc", passport_token: "abc" };
    const { result, path, init } = await sent("myWork", [], answer(200, work));
    expect([init.method, path]).toEqual(["GET", "/api/me/work"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(result).toEqual(work);
  });
});

describe("the calls that save", () => {
  it("editJob: PATCH /api/jobs/:id with client_id, field and value", async () => {
    const { result, path, init, json } = await sent(
      "editJob",
      [37, { field: "amount", value: 1200 }],
      answer(200, SAVED),
    );
    expect([init.method, path]).toEqual(["PATCH", "/api/jobs/37"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(json).toEqual({ client_id: ID, field: "amount", value: 1200 });
    expect(result.card.amount).toBe(1500);
  });

  it("undo: POST /api/undo with client_id", async () => {
    const done = {
      ...SAVED,
      intent: "undo",
      transcript: null,
      card: { kind: "done", can_undo: false },
    };
    const { result, path, init, json } = await sent("undo", [], answer(200, done));
    expect([init.method, path]).toEqual(["POST", "/api/undo"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(json).toEqual({ client_id: ID });
    expect(result.card).toEqual({ kind: "done", can_undo: false });
  });

  it("confirmAll: POST /api/jobs/confirm with client_id", async () => {
    const { path, init, json } = await sent("confirmAll", [], answer(200, SAVED));
    expect([init.method, path]).toEqual(["POST", "/api/jobs/confirm"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(json).toEqual({ client_id: ID });
  });

  it("confirmJob: POST /api/jobs/:id/confirm with client_id", async () => {
    const { path, init, json } = await sent("confirmJob", [37], answer(200, SAVED));
    expect([init.method, path]).toEqual(["POST", "/api/jobs/37/confirm"]);
    expect(json).toEqual({ client_id: ID });
  });

  it("markPaid: POST /api/jobs/:id/payment with client_id", async () => {
    const { path, init, json } = await sent("markPaid", [10], answer(200, SAVED));
    expect([init.method, path]).toEqual(["POST", "/api/jobs/10/payment"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(json).toEqual({ client_id: ID });
  });

  it("decide yes: approved, and never a reason", async () => {
    const { path, init, json } = await sent(
      "decide",
      [183, { decision: "yes", reason: undefined }],
      answer(200, SAVED),
    );
    expect([init.method, path]).toEqual(["POST", "/api/updates/183/decision"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(json).toEqual({ client_id: ID, decision: "approved" });
  });

  it("decide no: sent_back with its reason", async () => {
    const { json } = await sent(
      "decide",
      [183, { decision: "no", reason: "customer_refused" }],
      answer(200, SAVED),
    );
    expect(json).toEqual({ client_id: ID, decision: "sent_back", reason: "customer_refused" });
  });
});

describe("say", () => {
  it("typed text: a multipart form with client_id, screen, source and text only", async () => {
    const { result, path, init } = await sent(
      "say",
      [
        {
          screen: "jobs",
          source: "typed",
          text: "Sharma ji ki Swift",
          job_id: null,
          create: false,
        },
      ],
      answer(200, SAVED),
    );
    expect([init.method, path]).toEqual(["POST", "/api/say"]);
    expect(bearer(init)).toBe(`Bearer ${TOKEN}`);
    expect(init.body).toBeInstanceOf(FormData);
    // The browser writes the multipart boundary itself.
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(fieldsOf(init.body)).toEqual({
      client_id: ID,
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ki Swift",
    });
    expect(result.card).toMatchObject({ kind: "saved", amount: 1500, status: "completed" });
  });

  it("on a job page: job_id as a string", async () => {
    const { init } = await sent(
      "say",
      [{ screen: "job", source: "typed", text: "ho gaya", job_id: 37 }],
      answer(200, SAVED),
    );
    expect(fieldsOf(init.body)).toEqual({
      client_id: ID,
      screen: "job",
      source: "typed",
      text: "ho gaya",
      job_id: "37",
    });
  });

  it("a New job tap: create as the text true, and no job_id when there is none", async () => {
    const { init } = await sent(
      "say",
      [
        {
          screen: "job",
          source: "choice",
          text: "Verma ji ki Activa",
          job_id: undefined,
          create: true,
        },
      ],
      answer(200, SAVED),
    );
    const fields = fieldsOf(init.body);
    expect(fields.create).toBe("true");
    expect("job_id" in fields).toBe(false);
  });

  it.each([
    ["audio/webm", "speech.webm"],
    ["audio/webm;codecs=opus", "speech.webm"],
    ["audio/mp4", "speech.mp4"],
    ["audio/wav", "speech.wav"],
    ["", "speech.webm"],
  ])("voice: a %s clip goes as the file %s, with no text", async (type, filename) => {
    const blob = new Blob(["clip"], { type });
    const { init } = await sent(
      "say",
      [{ screen: "jobs", source: "voice", audio: blob, text: undefined }],
      answer(200, SAVED),
    );
    const form = init.body;
    const file = form.get("audio");
    expect(file).toBeInstanceOf(Blob);
    expect(file.name).toBe(filename);
    expect(file.size).toBe(4);
    expect(form.has("text")).toBe(false);
    expect(form.get("source")).toBe("voice");
    expect(form.get("client_id")).toBe(ID);
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("voice: the language the clip is spoken in goes with it, for the speech service", async () => {
    const blob = new Blob(["clip"], { type: "audio/webm" });
    const { init } = await sent(
      "say",
      [{ screen: "jobs", source: "voice", audio: blob, text: undefined, lang: "kn" }],
      answer(200, SAVED),
    );
    expect(init.body.get("lang")).toBe("kn");
    const none = await sent(
      "say",
      [{ screen: "jobs", source: "voice", audio: blob, text: undefined }],
      answer(200, SAVED),
    );
    expect(none.init.body.has("lang")).toBe(false);
  });

  it("words a new job's heading for a service centre only", async () => {
    const fresh = { ...SAVED, intent: "new_job", card: { ...SAVED.card, is_new: true } };
    const payload = [{ screen: "jobs", source: "typed", text: "Naya job" }];

    const { token: _raju, ...raju } = LOGIN_RAJU;
    await sent("me", [], answer(200, raju));
    expect((await sent("say", payload, answer(200, fresh))).result.card.title).toEqual(
      SAVED_TITLE.newJob,
    );

    await sent("login", [{ mobile: "9111111111", otp: "7085" }], answer(200, LOGIN_SONU));
    expect((await sent("say", payload, answer(200, fresh))).result.card.title).toEqual(
      SAVED_TITLE.saved,
    );
  });
});

describe("an accounts question (open_chat)", () => {
  const payload = [{ screen: "jobs", source: "typed", text: "Is mahine kitna kamaya?" }];

  it("asks the chat with the card's text and shows its reply as a plain message", async () => {
    const fetch = stubFetch(answer(200, OPEN_CHAT), answer(200, ASK));
    const result = await liveAdapter("say", { token: TOKEN, args: payload, clientId: ID });

    expect(fetch.mock.calls).toHaveLength(2);
    const [path, init] = fetch.mock.calls[1];
    expect([init.method, path]).toEqual(["POST", "/api/ask"]);
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      client_id: `${ID}-ask`,
      text: "Is mahine kitna kamaya?",
    });

    expect(result.reply).toEqual(ASK.reply);
    expect(result.card).toBeNull();
    expect(result.intent).toBe("ask_hisaab");
    expect(result.transcript).toBe(OPEN_CHAT.transcript);
    expect(result.mode).toEqual(ASK.mode);
  });

  it("keeps the chat's id inside 64 characters and apart from the say's", async () => {
    const long = "x".repeat(64);
    const fetch = stubFetch(answer(200, OPEN_CHAT), answer(200, ASK));
    await liveAdapter("say", { token: TOKEN, args: payload, clientId: long });
    const { client_id: id } = JSON.parse(fetch.mock.calls[1][1].body);
    expect(id).toHaveLength(64);
    expect(id).not.toBe(long);
    expect(id.endsWith("-ask")).toBe(true);
  });

  it.each([
    ["the chat refuses (a technician)", answer(403, { error: "not_allowed" })],
    ["the chat has no such thing", answer(404, { error: "not_found" })],
    ["the chat cannot read the question", answer(400, { error: "bad_request" })],
    ["the chat answers nothing", answer(200, {})],
  ])('shows the app\'s own line, not "Answering in the chat", when %s', async (_why, second) => {
    stubFetch(answer(200, OPEN_CHAT), second);
    const result = await liveAdapter("say", { token: TOKEN, args: payload, clientId: ID });
    expect(result.reply).toEqual(NO_ANSWER_HERE);
    // hi and en are pinned here; kn, bn and ta are the same line's other languages
    expect(result.reply).toMatchObject({
      hi: "यह सवाल अभी यहाँ नहीं देखा जा सकता।",
      en: "This question cannot be answered here yet.",
    });
    expect(result.card).toBeNull();
    expect(result.intent).toBe("ask_hisaab");
    expect(result.mode).toEqual(MODE);
  });

  it.each([
    ["the network drops", new TypeError("Failed to fetch"), { status: 0, code: "network" }],
    [
      "a proxy answers for the API",
      answer(502, "<html>Bad Gateway</html>"),
      { status: 502, code: "server_error" },
    ],
    ["the server fails", answer(500, { error: "server_error" }), { code: "server_error" }],
    ["the chat is still working", answer(409, { error: "in_progress" }), { code: "in_progress" }],
    [
      "the chat says wait",
      answer(429, { error: "slow_down" }, { "Retry-After": "90" }),
      { code: "slow_down", retryAfter: 90 },
    ],
    ["the session is gone", answer(401, { error: "no_session" }), { code: "no_session" }],
  ])("fails as the chat did when %s, so Retry or the sign-out follows", async (_w, second, as) => {
    stubFetch(answer(200, OPEN_CHAT), second);
    const error = await liveAdapter("say", { token: TOKEN, args: payload, clientId: ID }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject(as);
  });

  it("a Retry sends the say and the question again under the same two ids", async () => {
    const fetch = stubFetch(
      answer(200, OPEN_CHAT),
      new TypeError("Failed to fetch"),
      answer(200, OPEN_CHAT),
      answer(200, ASK),
    );
    const send = () => liveAdapter("say", { token: TOKEN, args: payload, clientId: ID });
    await expect(send()).rejects.toMatchObject({ code: "network" });
    expect((await send()).reply).toEqual(ASK.reply);
    const ids = fetch.mock.calls.map(([, init]) =>
      typeof init.body === "string" ? JSON.parse(init.body).client_id : init.body.get("client_id"),
    );
    expect(ids).toEqual([ID, `${ID}-ask`, ID, `${ID}-ask`]);
  });
});

describe("failures", () => {
  it("rejects with the API's error: status, code and Retry-After", async () => {
    stubFetch(answer(429, { error: "slow_down" }, { "Retry-After": "120" }));
    const error = await liveAdapter("login", { args: [{ mobile: "9", otp: "1" }] }).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: "slow_down", retryAfter: 120 });
  });

  it("rejects with a retryable server error for a proxy's 502 page", async () => {
    stubFetch(answer(502, "<html>Bad Gateway</html>"));
    const error = await liveAdapter("jobs", { token: TOKEN }).catch((e) => e);
    expect(error).toMatchObject({ status: 502, code: "server_error" });
  });

  it("rejects with the network error when fetch itself fails", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const error = await liveAdapter("say", {
      token: TOKEN,
      clientId: ID,
      args: [{ screen: "jobs", source: "typed", text: "hello" }],
    }).catch((e) => e);
    expect(error).toMatchObject({ status: 0, code: "network" });
  });

  it("me waits only as long as it is told to", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_path, { signal }) =>
            new Promise((_resolve, reject) => {
              signal.addEventListener("abort", () => reject(new Error("aborted")));
            }),
        ),
      );
      let error = null;
      liveAdapter("me", { token: TOKEN, timeoutMs: 10000 }).catch((e) => {
        error = e;
      });
      await vi.advanceTimersByTimeAsync(9999);
      expect(error).toBeNull();
      await vi.advanceTimersByTimeAsync(1);
      expect(error).toMatchObject({ status: 0, code: "network" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects an unknown call", async () => {
    stubFetch(answer(200, {}));
    const error = await liveAdapter("nope", { token: TOKEN }).catch((e) => e);
    expect(error).toMatchObject({ code: "not_found" });
  });
});

describe("the seam", () => {
  beforeEach(() => vi.resetModules());

  it("picks the mock in tests, and puts the reset hook in place for it", async () => {
    const fetch = stubFetch(answer(500, { error: "server_error" }));
    const seam = await import("@/api");
    expect(seam.API_KIND).toBe("mock");
    expect(await seam.api.health()).toMatchObject({ version: "mock" });
    expect(fetch).not.toHaveBeenCalled();
    expect(typeof window.kkMockReset).toBe("function");
  });

  it("the live adapter, once set, gets the seam's token and client_id", async () => {
    const seam = await import("@/api");
    const live = await import("./index.js");
    const fetch = stubFetch(answer(200, SAVED));
    seam.setAdapter(live.liveAdapter);
    seam.setToken("tok-9");
    try {
      await seam.api.markPaid(10);
      const [path, init] = fetch.mock.calls[0];
      expect(path).toBe("/api/jobs/10/payment");
      expect(init.headers.Authorization).toBe("Bearer tok-9");
      expect(JSON.parse(init.body).client_id).toEqual(expect.any(String));
    } finally {
      seam.setAdapter(null);
      seam.setToken(null);
    }
  });

  it("signupVerify passes trade through and leaves a blank team code out", async () => {
    const seam = await import("@/api");
    const seen = [];
    seam.setAdapter(async (name, { args }) => {
      seen.push([name, args]);
      return {};
    });
    try {
      await seam.api.signupVerify({
        mobile: "9111111111",
        otp: "7085",
        kind: "team",
        team_code: "",
        trade: "vehicle",
      });
      await seam.api.signupVerify({ mobile: "9111111111", otp: "7085", kind: "solo" });
    } finally {
      seam.setAdapter(null);
    }
    expect(seen).toEqual([
      ["signupVerify", [{ mobile: "9111111111", otp: "7085", kind: "team", trade: "vehicle" }]],
      ["signupVerify", [{ mobile: "9111111111", otp: "7085", kind: "solo" }]],
    ]);
  });
});
