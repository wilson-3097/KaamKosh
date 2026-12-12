import { afterEach, describe, expect, it, vi } from "vitest";
import { start } from "./recognition.js";

// A browser recogniser that ends after each phrase, as Chrome does at a short pause.
function fakeBrowser(phrases) {
  const made = [];
  class Fake {
    constructor() {
      made.push(this);
    }
    start() {
      const said = phrases.shift();
      queueMicrotask(() => {
        this.onstart?.();
        if (said)
          this.onresult?.({ results: [Object.assign([{ transcript: said }], { isFinal: true })] });
        // the browser ends the session; the next phrase comes after `gap` ms
        setTimeout(() => this.onend?.(), said === undefined ? 50 : 10);
      });
    }
    stop() {
      this.onend?.();
    }
    abort() {}
  }
  window.webkitSpeechRecognition = Fake;
  return made;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete window.webkitSpeechRecognition;
});

describe("recognition: a sentence ends only after 2 s of quiet", () => {
  it("joins the words of sessions the browser ended at short pauses", async () => {
    vi.useFakeTimers();
    const made = fakeBrowser(["Sharma ji ka fan theek kiya", "500 liye"]);
    const onStart = vi.fn();
    const listening = start({ onStart });
    // first phrase, a short pause, the second phrase, then quiet
    await vi.advanceTimersByTimeAsync(4000);
    const { text } = await listening.result;
    expect(text).toBe("Sharma ji ka fan theek kiya 500 liye");
    expect(made.length).toBeGreaterThanOrEqual(2);
    // the listening timer starts once, not again at each of the browser's restarts
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("keeps Chrome's continuous final segments in the visible interim line", async () => {
    vi.useFakeTimers();
    let instance;
    window.webkitSpeechRecognition = class {
      constructor() {
        instance = this;
      }
      start() {
        queueMicrotask(() => {
          this.onstart?.();
          this.onresult?.({
            resultIndex: 0,
            results: [Object.assign([{ transcript: "Sharma ji" }], { isFinal: true })],
          });
          this.onresult?.({
            resultIndex: 1,
            results: [
              Object.assign([{ transcript: "Sharma ji" }], { isFinal: true }),
              Object.assign([{ transcript: "ka pankha badla" }], { isFinal: false }),
            ],
          });
        });
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    };
    const partial = vi.fn();
    const listening = start({ onPartial: partial, continuous: true });
    await vi.advanceTimersByTimeAsync(200);
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka pankha badla");
    expect(instance.continuous).toBe(true);
    listening.cancel();
  });

  it("stop() ends at once with what was heard", async () => {
    vi.useFakeTimers();
    fakeBrowser(["fan badla"]);
    const listening = start();
    await vi.advanceTimersByTimeAsync(5);
    const done = listening.stop();
    await vi.advanceTimersByTimeAsync(5);
    expect((await done).text).toBe("fan badla");
  });
});

describe("recognition: the sentence ends 2 s after the last word, not when the browser gets round to it", () => {
  it("settles about 2 s after the words even while a fresh session waits for speech", async () => {
    vi.useFakeTimers();
    let sessions = 0;
    window.webkitSpeechRecognition = class {
      start() {
        sessions += 1;
        const first = sessions === 1;
        queueMicrotask(() => {
          this.onstart?.();
          if (first) {
            this.onresult?.({
              results: [Object.assign([{ transcript: "fan badla" }], { isFinal: true })],
            });
            setTimeout(() => this.onend?.(), 10);
          }
          // later sessions hear nothing and would wait ~8 s before ending
        });
      }
      stop() {
        queueMicrotask(() => this.onend?.());
      }
      abort() {}
    };
    let text = null;
    start().result.then((r) => {
      text = r.text;
    });
    await vi.advanceTimersByTimeAsync(1500);
    expect(text).toBe(null);
    await vi.advanceTimersByTimeAsync(1000);
    expect(text).toBe("fan badla");
  });
});

describe("recognition: errors", () => {
  const refuse = async (userAgent, code) => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { userAgent });
    window.webkitSpeechRecognition = class {
      start() {
        queueMicrotask(() => {
          this.onerror?.({ error: "service-not-allowed" });
          this.onend?.();
        });
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    };
    const listening = start();
    const settled = expect(listening.result).rejects.toMatchObject({ code });
    await vi.advanceTimersByTimeAsync(3000);
    await settled;
  };

  it("service-not-allowed on an iOS third-party browser is unsupported", () =>
    refuse("Mozilla/5.0 (iPhone) CriOS/120 Mobile Safari", "unsupported"));

  it("service-not-allowed on any other browser is denied", () =>
    refuse("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537", "denied"));
});

// One scripted recogniser object: `say` fires a result event with the whole list so far.
function scripted() {
  const made = [];
  class Fake {
    constructor() {
      this.index = made.length;
      made.push(this);
    }
    start() {
      queueMicrotask(() => this.onstart?.());
    }
    stop() {
      queueMicrotask(() => this.onend?.());
    }
    abort() {}
    say(list) {
      this.onresult?.({
        resultIndex: 0,
        results: list.map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal })),
      });
    }
  }
  window.webkitSpeechRecognition = Fake;
  return made;
}

describe("recognition: text from the whole result list", () => {
  it("does not duplicate words when every event repeats the earlier finals (Android)", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["Sharma ji", true]]);
    await vi.advanceTimersByTimeAsync(100);
    made[0].say([["Sharma ji", true]]); // the same final again
    await vi.advanceTimersByTimeAsync(100);
    made[0].say([
      ["Sharma ji", true],
      ["ka fan", true],
      ["badla", false],
    ]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka fan badla");
    listening.cancel();
  });

  it("the same single final delivered twice is the same text", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["fan badla", true]]);
    await vi.advanceTimersByTimeAsync(100);
    made[0].say([["fan badla", true]]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("fan badla");
    const done = listening.stop();
    await vi.advanceTimersByTimeAsync(10);
    expect((await done).text).toBe("fan badla");
  });

  it("a final replaces the interim it came from", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["Sharma ji ka pan", false]]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka pan");
    made[0].say([["Sharma ji ka pankha", true]]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka pankha");
    listening.cancel();
  });

  it("does not glue fragments and trims extra spaces", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([
      [" fan", true],
      ["badla  ", true],
      ["  500   liye", false],
    ]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("fan badla 500 liye");
    listening.cancel();
  });

  it("keeps a long sentence whole", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    const parts =
      "Sharma ji ke ghar ka fan badla aur capacitor bhi daala kul paanch sau rupaye liye kal aana hai".split(
        " ",
      );
    const list = [];
    for (const word of parts) {
      list.push([word, false]);
      made[0].say(list);
      await vi.advanceTimersByTimeAsync(90);
    }
    expect(partial).toHaveBeenLastCalledWith(parts.join(" "));
    listening.cancel();
  });

  it("restarts mid-sentence: the next session adds to the finals, and the last words are shown first", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["Sharma ji", true]]);
    made[0].say([
      ["Sharma ji", true],
      ["ka fan", false],
    ]);
    // the browser ends the session before the throttle fires: the last words must still go out
    made[0].onend();
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka fan");
    expect(made).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(0);
    made[1].say([["badla", true]]);
    await vi.advanceTimersByTimeAsync(100);
    // the interim tail of the ended session was not final: only finals are carried
    expect(partial).toHaveBeenLastCalledWith("Sharma ji badla");
    listening.cancel();
  });

  it("ignores a late event from an old recogniser object", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["fan badla", true]]);
    await vi.advanceTimersByTimeAsync(100);
    made[0].onend();
    await vi.advanceTimersByTimeAsync(0);
    made[1].say([["500 liye", true]]);
    await vi.advanceTimersByTimeAsync(100);
    made[0].say([["fan badla purana", true]]);
    made[0].onend();
    await vi.advanceTimersByTimeAsync(200);
    expect(partial).toHaveBeenLastCalledWith("fan badla 500 liye");
    expect(made).toHaveLength(2);
    listening.cancel();
  });

  it("sends partials at most every 80 ms, and the last one is not lost", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["a", false]]);
    made[0].say([["a b", false]]);
    made[0].say([["a b c", false]]);
    expect(partial).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenCalledTimes(2);
    expect(partial).toHaveBeenLastCalledWith("a b c");
    listening.cancel();
  });

  it("continuous is off unless asked for", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const one = start();
    expect(made[0].continuous).toBe(false);
    one.cancel();
    const two = start({ continuous: true });
    expect(made[1].continuous).toBe(true);
    two.cancel();
  });
});

describe("recognition: display-only preview", () => {
  it("survives a 4 s gap and keeps showing words", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    let settled = false;
    const listening = start({ display: true, continuous: true, onPartial: partial });
    listening.result.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["Sharma ji", true]]);
    await vi.advanceTimersByTimeAsync(4000);
    expect(settled).toBe(false);
    made[0].say([
      ["Sharma ji", true],
      ["ka fan", true],
    ]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("Sharma ji ka fan");
    listening.cancel();
    await expect(listening.result).rejects.toMatchObject({ code: "cancelled" });
  });

  it("starts a new session whenever the browser ends one, until cancel", async () => {
    vi.useFakeTimers();
    const made = scripted();
    const partial = vi.fn();
    const listening = start({ display: true, onPartial: partial });
    await vi.advanceTimersByTimeAsync(0);
    made[0].say([["fan badla", true]]);
    made[0].onend();
    await vi.advanceTimersByTimeAsync(150);
    expect(made).toHaveLength(2);
    // even after a long silence with nothing heard in the new session
    made[1].onend();
    await vi.advanceTimersByTimeAsync(10000);
    expect(made.length).toBeGreaterThan(2);
    made.at(-1).say([["500 liye", true]]);
    await vi.advanceTimersByTimeAsync(100);
    expect(partial).toHaveBeenLastCalledWith("fan badla 500 liye");
    listening.cancel();
    const count = made.length;
    await vi.advanceTimersByTimeAsync(1000);
    expect(made).toHaveLength(count);
  });
});
