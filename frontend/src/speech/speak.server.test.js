// The server's voice (POST /api/tts) as speak()'s first engine, and the device's voice when it fails.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canSpeak,
  isAudible,
  isSpeaking,
  onAudibleChange,
  prefetchSpeech,
  setAudioSource,
  speak,
  stopSpeaking,
} from "./speak.js";

/** One audio element for the file (speak.js keeps the first it makes). `mode` decides what play() does. */
class FakeAudio {
  static el = null;
  // "ok": plays until ended() | "denied": NotAllowedError | "error": plays, then the element errors
  // | "hang": play() never settles | "broken": play() rejects with a plain error
  static mode = "ok";
  static played = [];
  constructor() {
    FakeAudio.el = this;
    this.src = "";
    this.paused = true;
    this.currentTime = 0;
    this.duration = Number.NaN;
  }
  play() {
    if (FakeAudio.mode === "denied")
      return Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" }));
    if (FakeAudio.mode === "broken") return Promise.reject(new Error("decode"));
    if (FakeAudio.mode === "hang") return new Promise(() => {});
    FakeAudio.played.push(this.src);
    this.paused = false;
    Promise.resolve().then(() => {
      if (FakeAudio.mode === "error") this.onerror?.();
      else this.onplaying?.();
    });
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  /** The audio ran to its end. */
  ended() {
    this.paused = true;
    this.onended?.();
  }
}

const blob = (text = "mp3") => new Blob([text], { type: "audio/mpeg" });
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A fake device voice that records what it was asked to say. */
function installDeviceVoice() {
  const spoken = [];
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(text) {
        this.text = text;
      }
    },
  );
  window.speechSynthesis = {
    speaking: false,
    pending: false,
    paused: false,
    cancel: vi.fn(),
    resume: vi.fn(),
    speak(u) {
      spoken.push(u.text);
      u.onstart?.();
      u.onend?.();
    },
    getVoices: () => [{ lang: "en-IN", name: "x" }],
  };
  return spoken;
}

beforeAll(() => {
  window.Audio = FakeAudio;
  let n = 0;
  URL.createObjectURL = () => `blob:fake/${++n}`;
  URL.revokeObjectURL = () => {};
});
beforeEach(() => {
  FakeAudio.mode = "ok";
  FakeAudio.played = [];
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  stopSpeaking();
  setAudioSource(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.speechSynthesis = undefined;
});

describe("speak: the server's voice", () => {
  it("plays the server's audio, says it is speaking until the audio ends, and never uses the device voice", async () => {
    const spoken = installDeviceVoice();
    const source = vi.fn(async () => blob());
    setAudioSource(source);
    const { done } = speak("Yes, go ahead", "en-IN");
    expect(isSpeaking()).toBe(true);
    let ended = false;
    done.then(() => {
      ended = true;
    });
    await tick();
    expect(source).toHaveBeenCalledWith("Yes, go ahead", "en", expect.any(Number));
    expect(FakeAudio.played).toHaveLength(1);
    expect(ended).toBe(false);
    FakeAudio.el.ended();
    await expect(done).resolves.toEqual({ status: "complete", voice: "server" });
    expect(isSpeaking()).toBe(false);
    expect(spoken).toHaveLength(0);
  });

  it("works with no device voice at all", async () => {
    setAudioSource(async () => blob());
    expect(canSpeak()).toBe(true);
    const { done } = speak("हाँ, बोलिए", "hi");
    await tick();
    expect(FakeAudio.played).toHaveLength(1);
    FakeAudio.el.ended();
    await done;
  });

  it("falls back to the device voice when the server fails", async () => {
    const spoken = installDeviceVoice();
    setAudioSource(async () => {
      throw new Error("503");
    });
    await speak("Cancelled. Nothing saved.", "en").done;
    expect(spoken).toEqual(["Cancelled. Nothing saved."]);
    expect(FakeAudio.played).toHaveLength(0);
  });

  it("falls back to the device voice when the server is slower than the line's wait", async () => {
    vi.useFakeTimers();
    const spoken = installDeviceVoice();
    setAudioSource(() => new Promise(() => {})); // never answers
    const { done } = speak("Yes, go ahead", "en", { serverWaitMs: 3000 });
    await vi.advanceTimersByTimeAsync(2900);
    expect(spoken).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    await done;
    expect(spoken).toEqual(["Yes, go ahead"]);
  });

  it("stop() ends the audio and resolves done", async () => {
    setAudioSource(async () => blob());
    const line = speak("Rs 1500 for Sharma ji", "en");
    await tick();
    expect(FakeAudio.el.paused).toBe(false);
    line.stop();
    await expect(line.done).resolves.toEqual({ status: "stopped" });
    expect(FakeAudio.el.paused).toBe(true);
    expect(isSpeaking()).toBe(false);
  });

  it("a newer line replaces the one playing", async () => {
    const source = vi.fn(async (text) => blob(text));
    setAudioSource(source);
    const first = speak("first line", "en");
    await tick();
    const second = speak("second line", "en");
    await first.done; // the first is over at once
    await tick();
    expect(FakeAudio.played).toHaveLength(2);
    expect(isSpeaking()).toBe(true);
    FakeAudio.el.ended();
    await second.done;
    expect(isSpeaking()).toBe(false);
  });

  it("a line stopped while its audio is on the way never plays", async () => {
    let answer;
    setAudioSource(() => new Promise((r) => (answer = r)));
    const line = speak("late line", "en");
    await tick();
    stopSpeaking();
    answer(blob());
    await line.done;
    expect(FakeAudio.played).toHaveLength(0);
  });

  it("no tap yet: done rejects not-allowed and the line plays at the next tap", async () => {
    const spoken = installDeviceVoice();
    setAudioSource(async () => blob());
    FakeAudio.mode = "denied";
    await expect(speak("Yes, go ahead", "en").done).rejects.toMatchObject({
      message: "speech: not-allowed",
      code: "not-allowed",
    });
    expect(spoken).toHaveLength(0); // the device voice is refused too: no try
    FakeAudio.mode = "ok";
    document.dispatchEvent(new Event("pointerdown")); // not an activation event for touch
    await tick();
    expect(FakeAudio.played).toHaveLength(0);
    document.dispatchEvent(new Event("pointerup"));
    await tick();
    await tick();
    expect(FakeAudio.played).toHaveLength(1);
  });

  it("a prefetched line is asked for once, and speak() uses it", async () => {
    const source = vi.fn(async () => blob());
    setAudioSource(source);
    prefetchSpeech("Yes, go ahead", "en");
    prefetchSpeech("Yes, go ahead", "en");
    const { done } = speak("Yes, go ahead", "en");
    await tick();
    FakeAudio.el.ended();
    await done;
    expect(source).toHaveBeenCalledTimes(1);
  });

  it("a language the server does not speak goes to the device voice", async () => {
    const spoken = installDeviceVoice();
    const source = vi.fn(async () => blob());
    setAudioSource(source);
    await expect(speak("bonjour", "fr-FR").done).rejects.toMatchObject({ code: "no-voice" });
    expect(source).not.toHaveBeenCalled();
    expect(spoken).toHaveLength(0);
  });
});

/** Let the line get as far as its clip playing. */
async function playing(line) {
  await tick();
  await tick();
  return line;
}

describe("speak: how it ended", () => {
  it("resolves complete from the device voice, skipped for nothing to say", async () => {
    installDeviceVoice();
    await expect(speak("Yes", "en-IN").done).resolves.toEqual({
      status: "complete",
      voice: "device",
    });
    await expect(speak("   ", "en").done).resolves.toEqual({ status: "skipped" });
  });

  it("a refused session (code no_session or status 401) rejects auth and never tries the device voice", async () => {
    const spoken = installDeviceVoice();
    setAudioSource(async () => {
      throw Object.assign(new Error("no session"), { code: "no_session", status: 401 });
    });
    await expect(speak("Yes", "en").done).rejects.toMatchObject({ code: "auth" });
    setAudioSource(async () => {
      throw Object.assign(new Error("denied"), { status: 401 });
    });
    await expect(speak("Yes again", "en").done).rejects.toMatchObject({ code: "auth" });
    expect(spoken).toHaveLength(0);
    expect(isSpeaking()).toBe(false);
  });

  it("an audio error before any sound falls to the device voice; with no device voice it rejects error", async () => {
    FakeAudio.mode = "error";
    const spoken = installDeviceVoice();
    setAudioSource(async () => blob());
    await expect(speak("Yes", "en").done).resolves.toEqual({ status: "complete", voice: "device" });
    expect(spoken).toEqual(["Yes"]);
    window.speechSynthesis = undefined;
    await expect(speak("Yes two", "en").done).rejects.toMatchObject({
      code: "error",
      message: "audio: error",
    });
  });

  it("an audio error after sound started rejects error and does not repeat the line on the device", async () => {
    const spoken = installDeviceVoice();
    setAudioSource(async () => blob());
    const line = await playing(speak("Yes", "en"));
    const result = expect(line.done).rejects.toMatchObject({ code: "error" });
    FakeAudio.el.onerror();
    await result;
    expect(spoken).toHaveLength(0);
  });

  it("a play() that fails for another reason rejects error", async () => {
    FakeAudio.mode = "broken";
    setAudioSource(async () => blob());
    await expect(speak("Yes", "en").done).rejects.toMatchObject({ code: "error" });
  });

  it("a server that is too slow with no device voice rejects timeout", async () => {
    vi.useFakeTimers();
    setAudioSource(() => new Promise(() => {}));
    const result = expect(speak("Yes", "en", { serverWaitMs: 1000 }).done).rejects.toMatchObject({
      code: "timeout",
    });
    await vi.advanceTimersByTimeAsync(1100);
    await result;
  });

  it("an unplayable line with no device voice at all rejects no-voice or error, never as spoken", async () => {
    installDeviceVoice();
    window.speechSynthesis.getVoices = () => [{ lang: "en-IN", name: "x" }];
    await expect(speak("ನಮಸ್ಕಾರ", "kn").done).rejects.toMatchObject({
      code: "no-voice",
      message: expect.stringContaining("no-voice"),
    });
  });
});

describe("speak: the watchdog", () => {
  it("a clip that never ends rejects timeout after its length plus 3 s", async () => {
    vi.useFakeTimers();
    setAudioSource(async () => blob());
    const line = speak("Yes", "en");
    await vi.advanceTimersByTimeAsync(0);
    FakeAudio.el.duration = 5;
    FakeAudio.el.onloadedmetadata();
    const result = expect(line.done).rejects.toMatchObject({ code: "timeout" });
    await vi.advanceTimersByTimeAsync(7900);
    expect(isSpeaking()).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    await result;
    expect(isSpeaking()).toBe(false);
  });

  it("is 40 s at most, also when the length is not known", async () => {
    vi.useFakeTimers();
    setAudioSource(async () => blob());
    const line = speak("Yes", "en");
    await vi.advanceTimersByTimeAsync(0);
    FakeAudio.el.duration = 600;
    FakeAudio.el.onloadedmetadata();
    const result = expect(line.done).rejects.toMatchObject({ code: "timeout" });
    await vi.advanceTimersByTimeAsync(39900);
    expect(isSpeaking()).toBe(true);
    await vi.advanceTimersByTimeAsync(200);
    await result;
  });

  it("a play() that never settles ends at the 40 s cap", async () => {
    vi.useFakeTimers();
    FakeAudio.mode = "hang";
    setAudioSource(async () => blob());
    const result = expect(speak("Yes", "en").done).rejects.toMatchObject({ code: "timeout" });
    await vi.advanceTimersByTimeAsync(40100);
    await result;
  });
});

describe("speak: audible versus preparing", () => {
  it("is audible only from the clip's playing event until it ends, while speaking is true from the call", async () => {
    let resolveBlob;
    setAudioSource(() => new Promise((r) => (resolveBlob = r)));
    const seen = [];
    const off = onAudibleChange((v) => seen.push(v));
    const line = speak("Yes", "en");
    await tick();
    expect(isSpeaking()).toBe(true);
    expect(isAudible()).toBe(false);
    resolveBlob(blob());
    await playing(line);
    expect(isAudible()).toBe(true);
    FakeAudio.el.ended();
    await line.done;
    expect(isAudible()).toBe(false);
    expect(seen).toEqual([true, false]);
    off();
  });

  it("goes false at once when the audio fails, and never turns true for a refused play", async () => {
    FakeAudio.mode = "denied";
    setAudioSource(async () => blob());
    const seen = [];
    const off = onAudibleChange((v) => seen.push(v));
    await expect(speak("Yes", "en").done).rejects.toMatchObject({ code: "not-allowed" });
    expect(seen).toEqual([]);
    expect(isAudible()).toBe(false);
    off();
  });

  it("the device voice is audible from its start", async () => {
    const seen = [];
    installDeviceVoice();
    const off = onAudibleChange((v) => seen.push(v));
    await speak("Yes", "en").done;
    expect(seen).toEqual([true, false]);
    off();
  });

  it("stopSpeaking makes it false", async () => {
    setAudioSource(async () => blob());
    await playing(speak("Yes", "en"));
    expect(isAudible()).toBe(true);
    stopSpeaking();
    expect(isAudible()).toBe(false);
  });
});

describe("speak: the same line asked for twice", () => {
  it("returns the same handle while loading or playing, and a new one after it ended", async () => {
    const source = vi.fn(async () => blob());
    setAudioSource(source);
    const first = speak("Yes, go ahead", "en");
    expect(speak("Yes, go ahead", "en")).toBe(first);
    await playing(first);
    expect(speak("  Yes, go ahead ", "en")).toBe(first);
    const other = speak("Another line", "en");
    expect(other).not.toBe(first);
    await playing(other);
    expect(FakeAudio.played).toHaveLength(2);
  });

  it("returns the same handle while the line waits for a gesture, and a new one after it was said", async () => {
    setAudioSource(async () => blob());
    FakeAudio.mode = "denied";
    const first = speak("Yes, go ahead", "en");
    await expect(first.done).rejects.toMatchObject({ code: "not-allowed" });
    expect(speak("Yes, go ahead", "en")).toBe(first);
    FakeAudio.mode = "ok";
    document.dispatchEvent(new Event("click"));
    await playing(first);
    expect(FakeAudio.played).toHaveLength(1);
    const again = speak("Yes, go ahead", "en");
    expect(again).not.toBe(first); // the replay's own handle
    expect(FakeAudio.played).toHaveLength(1); // and it was not restarted
  });
});

describe("speak: long lines", () => {
  it("a line over 400 characters is split at sentences, fetched together and played in order", async () => {
    // five different sentences of about 190 characters each (a repeated piece would share one fetch)
    const text = [1, 2, 3, 4, 5].map((n) => `${`w${n} `.repeat(60).trim()}.`).join(" ");
    const asked = [];
    setAudioSource(async (piece) => {
      asked.push(piece);
      return blob(piece);
    });
    const line = speak(text, "en");
    await tick();
    expect(asked.length).toBeGreaterThanOrEqual(3);
    for (const piece of asked) expect(piece.length).toBeLessThanOrEqual(400);
    expect(asked.join(" ")).toBe(text);
    const urls = [];
    for (let i = 0; i < asked.length; i += 1) {
      await tick();
      await tick();
      expect(FakeAudio.played).toHaveLength(i + 1);
      urls.push(FakeAudio.el.src);
      FakeAudio.el.ended();
    }
    await expect(line.done).resolves.toEqual({ status: "complete", voice: "server" });
    expect(new Set(urls).size).toBe(asked.length);
  });

  it("stops between pieces when the line was replaced", async () => {
    const text = [1, 2, 3, 4, 5].map((n) => `${`w${n} `.repeat(60).trim()}.`).join(" ");
    setAudioSource(async (piece) => blob(piece));
    const line = speak(text, "en");
    await playing(line);
    expect(FakeAudio.played).toHaveLength(1);
    line.stop();
    await expect(line.done).resolves.toEqual({ status: "stopped" });
    await tick();
    expect(FakeAudio.played).toHaveLength(1);
  });
});

describe("unlockAudio", () => {
  const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0 Safari/537.36";

  it("plays the silent clip on any browser, resets the element once play() resolved, and records the result", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(CHROME);
    vi.resetModules();
    const mod = await import("./speak.js");
    expect(mod.isAudioUnlocked()).toBe(false);
    const result = mod.unlockAudio();
    expect(FakeAudio.played).toHaveLength(1); // played synchronously, inside the gesture
    expect(FakeAudio.played[0]).toMatch(/^data:audio\/wav/);
    await expect(result).resolves.toBe(true);
    expect(mod.isAudioUnlocked()).toBe(true);
    expect(FakeAudio.el.paused).toBe(true);
    expect(FakeAudio.el.currentTime).toBe(0);
  });

  it("a refusal leaves it locked, and the next call tries again", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(CHROME);
    vi.resetModules();
    const mod = await import("./speak.js");
    FakeAudio.mode = "denied";
    await expect(mod.unlockAudio()).resolves.toBe(false);
    expect(mod.isAudioUnlocked()).toBe(false);
    FakeAudio.mode = "ok";
    await expect(mod.unlockAudio()).resolves.toBe(true);
    expect(mod.isAudioUnlocked()).toBe(true);
  });

  it("works with no audio source set, and primeSpeech calls it without an utterance off iPhones", async () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(CHROME);
    const spoken = installDeviceVoice();
    vi.resetModules();
    const mod = await import("./speak.js");
    mod.primeSpeech();
    expect(FakeAudio.played).toHaveLength(1);
    expect(spoken).toHaveLength(0);
    await tick();
    expect(mod.isAudioUnlocked()).toBe(true);
  });

  it("does not pause a line that took the element after the unlock began", async () => {
    vi.resetModules();
    const mod = await import("./speak.js");
    mod.setAudioSource(async () => blob());
    const unlocked = mod.unlockAudio();
    const line = mod.speak("Yes", "en");
    await unlocked;
    await playing(line);
    expect(FakeAudio.el.paused).toBe(false);
    expect(mod.isAudioUnlocked()).toBe(true);
    mod.stopSpeaking();
  });
});
