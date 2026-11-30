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
  delete window.webkitSpeechRecognition;
});

describe("recognition: a sentence ends only after 3 s of quiet", () => {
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

describe("recognition: the sentence ends 3 s after the last word, not when the browser gets round to it", () => {
  it("settles about 3 s after the words even while a fresh session waits for speech", async () => {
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
    await vi.advanceTimersByTimeAsync(2500);
    expect(text).toBe(null);
    await vi.advanceTimersByTimeAsync(1000);
    expect(text).toBe("fan badla");
  });
});
