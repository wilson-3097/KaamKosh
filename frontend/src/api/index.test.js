import { beforeEach, describe, expect, it } from "vitest";
import { api, setMockDelay } from "@/api";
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
