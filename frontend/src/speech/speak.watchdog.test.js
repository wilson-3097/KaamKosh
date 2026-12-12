import { afterEach, expect, it, vi } from "vitest";
import { isSpeaking, speak } from "./speak.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("an older utterance finishing late does not clear the newer one's watchdog", async () => {
  vi.useFakeTimers();
  const said = [];
  window.speechSynthesis = {
    speaking: false,
    pending: false,
    paused: false,
    cancel() {},
    resume() {},
    speak(u) {
      said.push(u);
      u.onstart?.();
    },
    getVoices: () => [{ lang: "en-IN", name: "x" }],
  };
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(text) {
        this.text = text;
      }
    },
  );
  speak("aaaa", "en");
  await vi.advanceTimersByTimeAsync(0);
  speak("bbbb", "en");
  await vi.advanceTimersByTimeAsync(0);
  said[0].onend();
  said[0].onerror();
  await vi.advanceTimersByTimeAsync(3500);
  expect(isSpeaking()).toBe(false);
});

it("an engine still speaking at the budget is kept until twice the budget, then stopped", async () => {
  vi.useFakeTimers();
  const engine = {
    speaking: false,
    pending: false,
    paused: false,
    cancel: vi.fn(() => {
      engine.speaking = false;
    }),
    resume() {},
    speak(u) {
      engine.speaking = true; // the voice keeps talking: no onend
      u.onstart?.();
    },
    getVoices: () => [{ lang: "en-IN", name: "x" }],
  };
  window.speechSynthesis = engine;
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(text) {
        this.text = text;
      }
    },
  );
  const handle = speak("aaaa", "en"); // budget 3400 ms
  await vi.advanceTimersByTimeAsync(3600);
  expect(isSpeaking()).toBe(true);
  expect(engine.cancel).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(3600);
  expect(engine.cancel).toHaveBeenCalled();
  expect(isSpeaking()).toBe(false);
  await expect(handle.done).resolves.toEqual({ status: "complete", voice: "device" });
});
