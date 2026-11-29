import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWakeGate, isCancel, listen, matchWake } from "./wake.js";

describe("matchWake: what a recogniser makes of the brand word", () => {
  it("accepts the common mishearings and the brand as one word", () => {
    for (const text of [
      "hey come cash",
      "Hey kam kosh",
      "okay kamkosh",
      "hi calm cosh",
      "kaamkosh",
      "हे काम कोश",
      "ओके कामकोष",
    ])
      expect(matchWake(text), text).not.toBeNull();
    expect(matchWake("hey come cash fan badla 500").rest).toBe("fan badla 500");
    expect(matchWake("come here for cash")).toBeNull();
  });
});

describe("matchWake", () => {
  it("hears the phrase in its spellings, Latin and Devanagari", () => {
    for (const text of [
      "Hey KaamKosh",
      "hey kaam kosh",
      "Hey Kamkosh.",
      "okay kaamkosh",
      "OK Kaam Kosh",
      "हे कामकोष",
      "हे काम कोष",
      "हे काम कोश",
      "ओके कामकोष",
    ])
      expect(matchWake(text), text).toEqual({ rest: "" });
  });

  it("takes what is said in the same breath", () => {
    expect(matchWake("Hey KaamKosh, Sharma ji ka fan badla 500 liye")).toEqual({
      rest: "Sharma ji ka fan badla 500 liye",
    });
    expect(matchWake("हे कामकोष शर्मा जी का पंखा बदला 500 लिए")).toEqual({
      rest: "शर्मा जी का पंखा बदला 500 लिए",
    });
    expect(matchWake("um hey kaamkosh. wiring done")?.rest).toBe("wiring done");
  });

  it("is not fooled by other words", () => {
    for (const text of ["", "hey there", "Sharma ji ka kaam ho gaya", "hey kaamkoshal"])
      expect(matchWake(text), text).toBeNull();
  });
});

describe("isCancel", () => {
  it("hears a short hata do, undo or nahi", () => {
    for (const text of ["hata do", "Undo", "nahi", "नहीं", "हटा दो", "cancel that"])
      expect(isCancel(text), text).toBe(true);
  });
  it("ignores a whole sentence", () => {
    expect(isCancel("Sharma ji ka fan nahi chal raha tha, 500 liye")).toBe(false);
    expect(isCancel("")).toBe(false);
  });
});

describe("createWakeGate", () => {
  it("fires once, then waits for rearm and the cooldown", () => {
    let t = 0;
    const gate = createWakeGate({ cooldownMs: 1000, now: () => t });
    expect(gate.accept("hey kaamkosh")).toEqual({ rest: "" });
    expect(gate.accept("hey kaamkosh")).toBeNull(); // same result again
    gate.rearm();
    t = 500;
    expect(gate.accept("hey kaamkosh")).toBeNull(); // inside the cooldown
    t = 1500;
    expect(gate.accept("hey kaamkosh")).toEqual({ rest: "" });
  });
});

/** A browser recognition that can be fed results. */
function fakeRecognition() {
  const made = [];
  class Fake {
    constructor() {
      made.push(this);
    }
    start() {
      this.onstart?.();
    }
    abort() {
      this.aborted = true;
    }
    say(parts) {
      this.onresult?.({
        results: parts.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal })),
      });
    }
  }
  return { Fake, made };
}

describe("listen", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("wake: a phrase with words after it fires once with them, after the browser says final", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["hey kaamkosh sharma ji fan 500", false]]);
    expect(onWake).not.toHaveBeenCalled();
    made[0].say([["hey kaamkosh sharma ji fan 500 liye", true]]);
    vi.advanceTimersByTime(10);
    made[0].say([["hey kaamkosh sharma ji fan 500 liye", true]]); // a repeat is ignored
    vi.advanceTimersByTime(5000);
    expect(onWake).toHaveBeenCalledTimes(1);
    expect(onWake).toHaveBeenCalledWith("sharma ji fan 500 liye");
    expect(made[0].aborted).toBe(true);
  });

  it("wake: the phrase alone waits for a pause, then fires with nothing after it", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["hey kaamkosh", false]]);
    vi.advanceTimersByTime(500);
    expect(onWake).not.toHaveBeenCalled();
    vi.advanceTimersByTime(700);
    expect(onWake).toHaveBeenCalledWith("");
  });

  it("wake: talk without the phrase fires nothing", () => {
    const { Fake, made } = fakeRecognition();
    const onWake = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onWake });
    made[0].say([["Sharma ji ka kaam ho gaya", true]]);
    vi.advanceTimersByTime(5000);
    expect(onWake).not.toHaveBeenCalled();
  });

  it("starts again when the browser ends the session, and stops for good on stop()", () => {
    const { Fake, made } = fakeRecognition();
    const handle = listen({ mode: "wake", Recognition: Fake, onWake: vi.fn() });
    made[0].onend();
    vi.advanceTimersByTime(400);
    expect(made).toHaveLength(2);
    handle.stop();
    made[1].onend();
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(2);
  });

  it("cancel: a spoken hata do fires once; a sentence does not", () => {
    const { Fake, made } = fakeRecognition();
    const onCancel = vi.fn();
    listen({ mode: "cancel", Recognition: Fake, onCancel });
    made[0].say([["Sharma ji ka fan nahi chal raha tha aur 500 liye", false]]);
    expect(onCancel).not.toHaveBeenCalled();
    made[0].say([["hata do", false]]);
    made[0].say([["hata do", true]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("a refused microphone is reported once", () => {
    const { Fake, made } = fakeRecognition();
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: Fake, onError, onWake: vi.fn() });
    made[0].onerror({ error: "not-allowed" });
    expect(onError).toHaveBeenCalledWith("denied");
    made[0].onend?.();
    vi.advanceTimersByTime(1000);
    expect(made).toHaveLength(1);
  });

  it("without recognition it reports failed", () => {
    const onError = vi.fn();
    listen({ mode: "wake", Recognition: null, onError, onWake: vi.fn() });
    expect(onError).toHaveBeenCalledWith("failed");
  });
});
