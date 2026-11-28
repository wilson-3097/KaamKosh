import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, setAdapter, setMockDelay } from "@/api";
import { freshWorld, loginAs } from "@/api/mock/testkit.js";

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

  it("makes a new id when the failure is older than the retry window", async () => {
    vi.useFakeTimers();
    await failed(() => api.confirmAll());
    vi.advanceTimersByTime(29 * 1000);
    await failed(() => api.confirmAll());
    expect(sent[1][1]).toBe(sent[0][1]);
    vi.advanceTimersByTime(31 * 1000);
    await api.confirmAll();
    expect(sent[2][1]).not.toBe(sent[0][1]);
  });
});
