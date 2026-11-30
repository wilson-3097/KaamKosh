import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, announceMock, api, apiKindOf, setAdapter, setMockDelay, setToken } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";
import { onSessionLost, reportIfSessionLost } from "@/session/queryClient.js";

describe("the seam's client_id", () => {
  beforeEach(async () => {
    freshWorld();
    setMockDelay(0);
    await loginAs("imran");
  });

  it("takes the caller's own client_id: the same id is the same action", async () => {
    const payload = {
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ki Swift, brake pad badle, 1800 rupaye",
      client_id: "retry-me-1",
    };
    const first = await api.say(payload);
    const before = (await api.jobs()).jobs.length;
    const again = await api.say(payload);
    expect(again).toEqual(first);
    expect((await api.jobs()).jobs.length).toBe(before);
  });

  it("makes a fresh id when none is given: the same words twice are two actions", async () => {
    const payload = {
      screen: "jobs",
      source: "typed",
      text: "Sharma ji ki Swift, brake pad badle, 1800 rupaye",
    };
    const first = await api.say(payload);
    const second = await api.say(payload);
    expect(first.card.kind).toBe("saved");
    expect(second.card.kind).toBe("saved");
    expect(second).not.toEqual(first);
  });
});

describe("the client_id the seam keeps for a retry", () => {
  const sent = [];
  let failing = false;

  beforeEach(() => {
    sent.length = 0;
    failing = false;
    setAdapter(async (name, { clientId }) => {
      sent.push([name, clientId]);
      if (failing) throw new ApiError(0, "network");
      return { ok: true };
    });
  });
  afterEach(() => {
    setAdapter(null);
    vi.useRealTimers();
  });

  const failed = async (send) => {
    failing = true;
    await expect(send()).rejects.toMatchObject({ code: "network" });
    failing = false;
  };

  it("uses the same id when the same action is sent again straight after a failure", async () => {
    await failed(() => api.undo());
    await api.undo();
    expect(sent[1]).toEqual(sent[0]);
    // It went through: the next undo is a new action.
    await api.undo();
    expect(sent[2][1]).not.toBe(sent[0][1]);
  });

  it("makes a new id once another action has gone through in between", async () => {
    await failed(() => api.undo());
    await api.markPaid(3);
    await api.undo();
    expect(sent.map(([name]) => name)).toEqual(["undo", "markPaid", "undo"]);
    expect(sent[2][1]).not.toBe(sent[0][1]);
  });

  it("makes a new id when the failure is older than the retry window (2 minutes)", async () => {
    vi.useFakeTimers();
    await failed(() => api.confirmAll());
    // Well past the voice loop's 30 s wait: a Retry tapped now is still the same action.
    vi.advanceTimersByTime(119 * 1000);
    await failed(() => api.confirmAll());
    expect(sent[1][1]).toBe(sent[0][1]);
    vi.advanceTimersByTime(121 * 1000);
    await api.confirmAll();
    expect(sent[2][1]).not.toBe(sent[0][1]);
  });

  describe("while the call is still on its way", () => {
    let settle;
    beforeEach(() => {
      settle = [];
      setAdapter((name, { clientId }) => {
        sent.push([name, clientId]);
        return new Promise((resolve, reject) => settle.push({ resolve, reject }));
      });
    });

    it("keeps the id however long the call takes: the window opens when it fails", async () => {
      vi.useFakeTimers();
      const first = api.undo();
      // The voice loop gave up long ago, the request is still out.
      vi.advanceTimersByTime(5 * 60 * 1000);
      const second = api.undo();
      expect(sent[1][1]).toBe(sent[0][1]);

      // It fails only now: the two minutes are counted from here.
      settle[0].reject(new ApiError(0, "network"));
      settle[1].reject(new ApiError(0, "network"));
      await expect(first).rejects.toMatchObject({ code: "network" });
      await expect(second).rejects.toMatchObject({ code: "network" });
      vi.advanceTimersByTime(119 * 1000);
      const third = api.undo();
      expect(sent[2][1]).toBe(sent[0][1]);
      settle[2].resolve({ ok: true });
      await third;
    });

    it("does not bring an id back when an older try fails after the action went through", async () => {
      const first = api.undo();
      const second = api.undo();
      expect(sent[1][1]).toBe(sent[0][1]);
      settle[1].resolve({ ok: true });
      await second;
      settle[0].reject(new ApiError(0, "network"));
      await expect(first).rejects.toMatchObject({ code: "network" });
      // The undo went through: the next one is a new action, not a replay of the old answer.
      const next = api.undo();
      expect(sent[2][1]).not.toBe(sent[0][1]);
      settle[2].resolve({ ok: true });
      await next;
    });
  });
});

describe("which adapter answers", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is the mock in the tests, whatever else is set", () => {
    expect(apiKindOf({ MODE: "test" })).toBe("mock");
    expect(apiKindOf({ MODE: "test", VITE_API: "live" })).toBe("mock");
  });

  it("is the mock in a dev server that asks for it", () => {
    expect(apiKindOf({ MODE: "development", DEV: true, VITE_API: "mock" })).toBe("mock");
    expect(apiKindOf({ MODE: "development", DEV: true })).toBe("live");
  });

  it("is never the mock in a build that only says VITE_API=mock", () => {
    const build = { MODE: "production", DEV: false, PROD: true, VITE_API: "mock" };
    expect(apiKindOf(build)).toBe("live");
    expect(apiKindOf({ ...build, VITE_ALLOW_MOCK_BUILD: "true" })).toBe("mock");
    expect(apiKindOf({ ...build, VITE_ALLOW_MOCK_BUILD: "1" })).toBe("live");
    // Allowing the mock does not ask for it.
    expect(apiKindOf({ MODE: "production", VITE_ALLOW_MOCK_BUILD: "true" })).toBe("live");
    expect(apiKindOf()).toBe("live");
  });

  it("says in the console when the mock answers outside the tests, and only then", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    announceMock("mock", { MODE: "test" });
    announceMock("live", { MODE: "production" });
    expect(info).not.toHaveBeenCalled();
    announceMock("mock", { MODE: "development", DEV: true });
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toMatch(/mock/i);
  });
});

describe("api.me", () => {
  afterEach(() => setAdapter(null));

  it("passes a shorter wait on to the adapter when one is asked for", async () => {
    const seen = [];
    setAdapter(async (name, request) => {
      seen.push([name, request.timeoutMs]);
      return {};
    });
    await api.me({ timeoutMs: 10000 });
    await api.me();
    expect(seen).toEqual([
      ["me", 10000],
      ["me", undefined],
    ]);
  });
});

describe("the calls added for the redesign", () => {
  /** An adapter that records each call and answers with what `reply` makes of it. */
  function recorder(reply = () => null) {
    const calls = [];
    setAdapter(async (name, request) => {
      calls.push({ name, ...request });
      return reply(name, request);
    });
    return calls;
  }
  afterEach(() => setAdapter(null));

  it("hisaab sends the month only when one is given", async () => {
    const calls = recorder();
    await api.hisaab();
    await api.hisaab({ month: "2026-10" });
    await api.hisaab({ month: "" });
    expect(calls.map((c) => [c.name, c.args, c.clientId])).toEqual([
      ["hisaab", [{}], undefined],
      ["hisaab", [{ month: "2026-10" }], undefined],
      ["hisaab", [{}], undefined],
    ]);
  });

  it("chat, clearChat, customer, mergeCustomer, commitHeld and cancelHeld carry no client_id", async () => {
    const calls = recorder();
    await api.chat();
    await api.clearChat();
    await api.customer(8);
    await api.mergeCustomer(8, { into: 9 });
    await api.commitHeld("h1");
    await api.cancelHeld("h1");
    expect(calls.map((c) => [c.name, c.args, c.clientId])).toEqual([
      ["chat", [], undefined],
      ["clearChat", [], undefined],
      ["customer", [8], undefined],
      ["mergeCustomer", [8, { into: 9 }], undefined],
      ["commitHeld", ["h1"], undefined],
      ["cancelHeld", ["h1"], undefined],
    ]);
  });

  it("ask is once-only: a client_id is made, or the caller's own is used", async () => {
    const calls = recorder();
    await api.ask({ text: "kitna kamaya" });
    await api.ask({ text: "kitna kamaya", client_id: "mine-1" });
    expect(calls[0].clientId).toEqual(expect.any(String));
    expect(calls[0].clientId.length).toBeGreaterThan(0);
    expect(calls[0].args).toEqual([{ text: "kitna kamaya" }]);
    expect(calls[1].clientId).toBe("mine-1");
  });

  it("ask keeps its id for a retry after a network failure, then makes a new one", async () => {
    let fail = true;
    const calls = recorder(() => {
      if (fail) throw new ApiError(0, "network");
      return null;
    });
    await expect(api.ask({ text: "q" })).rejects.toMatchObject({ code: "network" });
    fail = false;
    await api.ask({ text: "q" });
    await api.ask({ text: "q" });
    expect(calls[1].clientId).toBe(calls[0].clientId);
    expect(calls[2].clientId).not.toBe(calls[0].clientId);
  });

  it("say passes hold and in_cancel_window on", async () => {
    const calls = recorder();
    await api.say({
      screen: "jobs",
      source: "typed",
      text: "x",
      hold: true,
      in_cancel_window: true,
    });
    expect(calls[0].args[0]).toMatchObject({ hold: true, in_cancel_window: true });
  });

  it("exportJobs gives the file name and a blob, whether the adapter sends a blob or text", async () => {
    recorder(() => ({ filename: "a.csv", blob: new Blob(["x"], { type: "text/csv" }) }));
    const fromBlob = await api.exportJobs();
    expect(fromBlob.filename).toBe("a.csv");
    expect(await fromBlob.blob.text()).toBe("x");
    recorder(() => ({ filename: "b.csv", text: "y,z\n" }));
    const fromText = await api.exportJobs();
    expect(fromText.blob.type).toBe("text/csv;charset=utf-8");
    expect(await fromText.blob.text()).toBe("y,z\n");
  });

  it("answers from the mock world end to end", async () => {
    setAdapter(null);
    freshWorld();
    setMockDelay(0);
    await loginAs("imran");
    expect((await api.hisaab()).month).toBe("2026-11");
    expect((await api.customer(1)).stats.jobs).toBe(2);
    await api.ask({ text: "kitna kamaya" });
    expect((await api.chat()).messages).toHaveLength(2);
    expect((await api.exportJobs()).filename).toBe("kaamkosh-jobs.pdf");
  });
});

describe("a late refusal of an old session", () => {
  afterEach(() => {
    setAdapter(null);
    setToken(null);
  });

  it("is marked stale when the token changed meanwhile, and does not sign out the new session", async () => {
    let refuse;
    setAdapter((name) =>
      name === "jobs"
        ? new Promise((_, reject) => {
            refuse = () => reject(new ApiError(401, "no_session"));
          })
        : Promise.resolve(null),
    );
    setToken("old");
    const late = api.jobs().catch((error) => error);
    setToken("new"); // signed in again before the old call was answered
    refuse();
    const error = await late;
    expect(error.code).toBe("no_session");
    expect(error.stale).toBe(true);
    const lost = vi.fn();
    const off = onSessionLost(lost);
    expect(reportIfSessionLost(error)).toBe(false);
    off();
    expect(lost).not.toHaveBeenCalled();
  });

  it("still signs out when the refused token is the current one", async () => {
    setAdapter(() => Promise.reject(new ApiError(401, "no_session")));
    setToken("now");
    const error = await api.jobs().catch((e) => e);
    expect(error.stale).toBeUndefined();
    const lost = vi.fn();
    const off = onSessionLost(lost);
    expect(reportIfSessionLost(error)).toBe(true);
    off();
    expect(lost).toHaveBeenCalledOnce();
  });
});
