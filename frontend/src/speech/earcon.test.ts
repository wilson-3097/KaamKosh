import { afterEach, describe, expect, it, vi } from "vitest";

/** A WebAudio stand-in whose context stays in `state` (Chrome keeps it "suspended" until the page had a tap). */
function fakeAudio(state: string, resumes = false) {
  const created: string[] = [];
  const contexts: { state: string; resume: ReturnType<typeof vi.fn> }[] = [];
  const node = () => ({
    connect: (n: unknown) => n ?? node(),
    start: () => created.push("start"),
    stop: () => {},
    type: "",
    frequency: { setValueAtTime: () => {} },
    gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
  });
  class Ctx {
    state = state;
    currentTime = 0;
    destination = {};
    resume = vi.fn(() => {
      if (resumes) this.state = "running";
      return Promise.resolve();
    });
    constructor() {
      contexts.push(this);
    }
    createOscillator = node;
    createGain = node;
  }
  vi.stubGlobal("AudioContext", Ctx);
  return Object.assign(created, { contexts });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("playCue", () => {
  it("plays two notes when the audio is running", async () => {
    const started = fakeAudio("running");
    const { playCue } = await import("./earcon.ts");
    expect(playCue("wake")).toBe(true);
    expect(started).toHaveLength(2);
  });

  it("schedules nothing and says so while the audio is still locked", async () => {
    const started = fakeAudio("suspended");
    const { playCue } = await import("./earcon.ts");
    expect(playCue("wake")).toBe(false);
    expect(started).toHaveLength(0);
  });
});

describe("the gesture listeners", () => {
  const fire = async (type: string) => {
    window.dispatchEvent(new Event(type));
    await Promise.resolve();
    await Promise.resolve();
  };

  it("resume on pointerup, keydown and click, not on pointerdown", async () => {
    const audio = fakeAudio("suspended");
    const { resumeAudio } = await import("./earcon.ts");
    await resumeAudio(); // makes the context
    const ctx = audio.contexts[0];
    ctx.resume.mockClear();
    await fire("pointerdown");
    expect(ctx.resume).not.toHaveBeenCalled();
    for (const type of ["pointerup", "keydown", "click"]) {
      ctx.resume.mockClear();
      await fire(type);
      expect(ctx.resume).toHaveBeenCalledTimes(1);
    }
  });

  it("stay until the context really runs, then go", async () => {
    const audio = fakeAudio("suspended", true);
    const { unlockAudio } = await import("./earcon.ts");
    expect(await unlockAudio()).toBe(true); // creates it and resumes
    const ctx = audio.contexts[0];
    ctx.resume.mockClear();
    ctx.state = "suspended";
    await fire("pointerup");
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    ctx.resume.mockClear();
    await fire("pointerup");
    expect(ctx.resume).not.toHaveBeenCalled(); // running: listeners removed
  });

  it("are kept when resume() resolves but the context is still suspended", async () => {
    const audio = fakeAudio("suspended", false);
    const { resumeAudio } = await import("./earcon.ts");
    expect(await resumeAudio()).toBe(false);
    const ctx = audio.contexts[0];
    await fire("click");
    await fire("click");
    expect(ctx.resume.mock.calls.length).toBeGreaterThanOrEqual(3);
  });
});
