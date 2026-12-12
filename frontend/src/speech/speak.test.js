import { afterEach, describe, expect, it, vi } from "vitest";
import { chunkText, pickVoice, primeSpeech, speak, stopSpeaking } from "./speak.js";

afterEach(() => {
  stopSpeaking(); // a line waiting for a tap must not outlive its test
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.speechSynthesis = undefined;
});

class Utterance {
  constructor(text) {
    this.text = text;
  }
}

/** A fake engine: `on(u)` decides what an utterance does (default: starts, then ends). */
function install({ voices = [{ lang: "en-IN", name: "x" }], on, extra = {} } = {}) {
  const spoken = [];
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  const engine = {
    speaking: false,
    pending: false,
    paused: false,
    cancel: vi.fn(),
    resume: vi.fn(),
    speak(u) {
      spoken.push(u);
      if (on) on(u);
      else {
        u.onstart?.();
        u.onend?.();
      }
    },
    getVoices: () => voices,
    ...extra,
  };
  window.speechSynthesis = engine;
  return { engine, spoken };
}

describe("speak: Chrome may never fire onend", () => {
  it("finishes by itself after 3 s plus 100 ms a character", async () => {
    vi.useFakeTimers();
    install({ on: (u) => u.onstart?.() }); // it began, but onend never comes
    const { done } = speak("hello", "en");
    let ended = false;
    done.then(() => {
      ended = true;
    });
    await vi.advanceTimersByTimeAsync(3400);
    expect(ended).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(ended).toBe(true);
  });
});

describe("speak: a language with no voice", () => {
  it("stays silent by default, and uses an installed voice when asked", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { spoken } = install();
    await expect(speak("namaste", "kn").done).rejects.toMatchObject({ code: "no-voice" });
    expect(spoken).toHaveLength(0);
    await expect(speak("namaste", "kn", { anyVoice: true }).done).resolves.toEqual({
      status: "complete",
      voice: "device",
    });
    expect(spoken).toHaveLength(1);
    expect(spoken[0].voice.lang).toBe("en-IN");
  });
});

describe("speak: the voice list", () => {
  it("waits for voiceschanged when the list is empty at first", async () => {
    vi.useFakeTimers();
    let list = [];
    const handlers = new Set();
    const { spoken } = install({
      voices: [],
      extra: {
        getVoices: () => list,
        addEventListener: (_n, f) => handlers.add(f),
        removeEventListener: (_n, f) => handlers.delete(f),
      },
    });
    const { done } = speak("Namaste", "hi");
    await vi.advanceTimersByTimeAsync(200);
    expect(spoken).toHaveLength(0);
    list = [
      { lang: "en-IN", name: "e" },
      { lang: "hi_IN", name: "h" },
    ];
    for (const f of handlers) f();
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(spoken[0].voice.name).toBe("h");
    expect(spoken[0].lang).toBe("hi-IN");
  });

  it("speaks by the language tag when no voice ever comes", async () => {
    vi.useFakeTimers();
    const { spoken } = install({
      voices: [],
      extra: { addEventListener() {}, removeEventListener() {} },
    });
    const { done } = speak("Namaste", "hi");
    await vi.advanceTimersByTimeAsync(3000);
    await done;
    expect(spoken[0].voice).toBeUndefined();
    expect(spoken[0].lang).toBe("hi-IN");
  });

  it("picks the same tag, then the same language, then (when asked) English, preferring installed voices", () => {
    const v = [
      { lang: "hi-IN", name: "online", localService: false },
      { lang: "hi-IN", name: "local", localService: true },
      { lang: "en-US", name: "us" },
      { lang: "en-IN", name: "in" },
    ];
    expect(pickVoice(v, "hi-IN").name).toBe("local");
    expect(pickVoice(v, "hi").name).toBe("local");
    expect(pickVoice(v, "kn-IN")).toBeNull();
    expect(pickVoice(v, "kn-IN", true).name).toBe("in");
    expect(pickVoice([{ lang: "fr-FR", name: "f", default: true }], "kn-IN", true).name).toBe("f");
    expect(pickVoice([], "hi-IN")).toBeUndefined();
  });
});

describe("speak: long text", () => {
  it("is cut at sentences into pieces of at most 180 characters", () => {
    const text = "Sharma ji ka fan badla. ".repeat(20);
    const parts = chunkText(text);
    expect(parts.length).toBeGreaterThan(2);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(180);
    expect(parts.join(" ")).toBe(text.trim());
    expect(chunkText("x".repeat(400)).every((p) => p.length <= 180)).toBe(true);
    expect(chunkText("Ek. Do.")).toEqual(["Ek. Do."]);
  });

  it("is said piece by piece, in order, and resolves at the end", async () => {
    const { spoken } = install();
    await speak("Sharma ji ka fan badla. ".repeat(20), "en").done;
    expect(spoken.length).toBeGreaterThan(2);
    expect(spoken.map((u) => u.text).join(" ")).toBe("Sharma ji ka fan badla. ".repeat(20).trim());
  });
});

describe("speak: failing", () => {
  it("rejects when the browser refuses (no tap yet)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    install({ on: (u) => u.onerror?.({ error: "not-allowed" }) });
    await expect(speak("hello", "en").done).rejects.toMatchObject({
      code: "not-allowed",
      message: "speech: not-allowed",
    });
  });

  it("a line refused for want of a tap is said at the next tap, once", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    let allowed = false;
    const { spoken } = install({
      on: (u) => {
        if (!allowed) u.onerror?.({ error: "not-allowed" });
        else {
          u.onstart?.();
          u.onend?.();
        }
      },
    });
    await expect(speak("hello", "en").done).rejects.toThrow("not-allowed");
    expect(spoken).toHaveLength(1);
    allowed = true;
    document.dispatchEvent(new Event("pointerdown")); // not an activation event for touch
    document.dispatchEvent(new Event("pointercancel"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(spoken).toHaveLength(1);
    document.dispatchEvent(new Event("pointerup"));
    await vi.waitFor(() => expect(spoken).toHaveLength(2));
    document.dispatchEvent(new Event("pointerup"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(spoken).toHaveLength(2);
  });

  it("clears the engine and tries once more when nothing starts, then rejects", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { engine, spoken } = install({ on: () => {} });
    const result = speak("hello", "en").done;
    const seen = expect(result).rejects.toMatchObject({ code: "no-start" });
    await vi.advanceTimersByTimeAsync(6000);
    await seen;
    expect(spoken).toHaveLength(2);
    expect(engine.cancel).toHaveBeenCalled();
  });

  it("stop() ends it quietly, with no rejection", async () => {
    vi.useFakeTimers();
    const { engine } = install({ on: (u) => u.onstart?.() });
    const handle = speak("hello", "en");
    await vi.advanceTimersByTimeAsync(10);
    handle.stop();
    expect(engine.cancel).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    await expect(handle.done).resolves.toEqual({ status: "stopped" });
  });
});

describe("primeSpeech", () => {
  it("says nothing off iPhones: an empty line wedges Chrome's engine", () => {
    const { spoken } = install();
    vi.stubGlobal(
      "Audio",
      class {
        play() {
          return Promise.resolve();
        }
        pause() {}
      },
    );
    window.Audio = globalThis.Audio;
    primeSpeech();
    expect(spoken).toHaveLength(0);
  });

  it("says one silent empty line on an iPhone, once", () => {
    const { spoken } = install();
    window.Audio = undefined;
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)",
    );
    primeSpeech();
    primeSpeech();
    expect(spoken.map((u) => u.text)).toEqual([" "]);
  });
});

describe("speak: the outcome", () => {
  it("resolves complete with the device voice", async () => {
    install();
    await expect(speak("hello", "en").done).resolves.toEqual({
      status: "complete",
      voice: "device",
    });
  });

  it("rejects no-voice when the device has voices but none for the language", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    install();
    await expect(speak("namaste", "kn").done).rejects.toMatchObject({ code: "no-voice" });
  });

  it("an engine error other than a refusal rejects with code error", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    install({ on: (u) => u.onerror?.({ error: "synthesis-failed" }) });
    await expect(speak("hello", "en").done).rejects.toMatchObject({ code: "error" });
  });

  it("is audible from the utterance's start, not before", async () => {
    vi.useFakeTimers();
    let start;
    install({ on: (u) => (start = u.onstart) });
    const seen = [];
    const { onAudibleChange, isAudible, stopSpeaking } = await import("./speak.js");
    const off = onAudibleChange((v) => seen.push(v));
    speak("hello", "en");
    await vi.advanceTimersByTimeAsync(100);
    expect(isAudible()).toBe(false);
    start();
    expect(isAudible()).toBe(true);
    stopSpeaking();
    expect(seen).toEqual([true, false]);
    off();
  });
});

describe("speak: the utterance tag", () => {
  it("is en-IN for an English line even when the only English voice is en-US", async () => {
    const { spoken } = install({ voices: [{ lang: "en-US", name: "us" }] });
    await speak("Removed the last change.", "en").done;
    expect(spoken[0].voice.name).toBe("us");
    expect(spoken[0].lang).toBe("en-IN");
  });
});
