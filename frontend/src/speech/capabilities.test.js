import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canRecord,
  hasRecognition,
  micPermission,
  pickEngine,
  requestMicPermission,
  watchMicPermission,
} from "@/speech/capabilities.js";
import { clipFile } from "@/speech/recorder.js";

class FakeRecognition {}
class FakeRecorder {}

function giveRecognition() {
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
}

function giveRecorder({ secure = true } = {}) {
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("isSecureContext", secure);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => Promise.resolve() } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("capabilities", () => {
  it("finds no engine in a browser with neither", () => {
    expect(hasRecognition()).toBe(false);
    expect(canRecord()).toBe(false);
    expect(pickEngine({ speech: "sarvam" })).toBeNull();
    expect(pickEngine({ speech: "none" })).toBeNull();
    expect(pickEngine(null)).toBeNull();
  });

  it("sees the browser's own recognition, prefixed or not", () => {
    giveRecognition();
    expect(hasRecognition()).toBe(true);
    vi.unstubAllGlobals();
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    expect(hasRecognition()).toBe(true);
  });

  it("can record only with MediaRecorder, getUserMedia and a secure context", () => {
    giveRecorder();
    expect(canRecord()).toBe(true);
    giveRecorder({ secure: false });
    expect(canRecord()).toBe(false);
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", {});
    expect(canRecord()).toBe(false);
  });

  it("picks the recorder only when the server has a speech path", () => {
    giveRecorder();
    giveRecognition();
    expect(pickEngine({ speech: "sarvam" })).toBe("recorder");
    expect(pickEngine({ speech: "none" })).toBe("recognition");
    expect(pickEngine(undefined)).toBe("recognition");
  });

  it("falls back to recognition when the browser cannot record", () => {
    giveRecognition();
    expect(pickEngine({ speech: "sarvam" })).toBe("recognition");
  });

  it("has no engine when the server has no speech path and the browser has no recognition", () => {
    giveRecorder();
    expect(pickEngine({ speech: "none" })).toBeNull();
  });
});

describe("micPermission", () => {
  it("is unknown where the browser cannot say", async () => {
    vi.stubGlobal("navigator", {});
    expect(await micPermission()).toBe("unknown");
  });

  it("reports what the browser says", async () => {
    for (const state of ["granted", "prompt", "denied"]) {
      vi.stubGlobal("navigator", { permissions: { query: () => Promise.resolve({ state }) } });
      expect(await micPermission()).toBe(state);
    }
  });

  it("is unknown when the browser refuses the question", async () => {
    vi.stubGlobal("navigator", {
      permissions: { query: () => Promise.reject(new TypeError("no such permission")) },
    });
    expect(await micPermission()).toBe("unknown");
  });
});

describe("requestMicPermission", () => {
  it("opens and releases a probe stream", async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia },
    });
    vi.stubGlobal("window", {
      isSecureContext: true,
      MediaRecorder: class {},
    });
    await expect(requestMicPermission()).resolves.toBe("granted");
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(stop).toHaveBeenCalledOnce();
  });

  it("normalizes a browser refusal", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")),
      },
    });
    vi.stubGlobal("window", { isSecureContext: true, MediaRecorder: class {} });
    await expect(requestMicPermission()).resolves.toBe("denied");
  });

  const secure = () => vi.stubGlobal("window", { isSecureContext: true, MediaRecorder: class {} });
  const refusing = () => vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError"));

  it("a dismissed prompt (permission still prompt) is dismissed, not denied", async () => {
    secure();
    vi.stubGlobal("navigator", {
      permissions: { query: async () => ({ state: "prompt" }) },
      mediaDevices: { getUserMedia: refusing() },
    });
    await expect(requestMicPermission()).resolves.toBe("dismissed");
  });

  it("a real block (permission denied) is denied", async () => {
    secure();
    vi.stubGlobal("navigator", {
      permissions: { query: async () => ({ state: "denied" }) },
      mediaDevices: { getUserMedia: refusing() },
    });
    await expect(requestMicPermission()).resolves.toBe("denied");
  });

  it("an already granted permission does not open the microphone", async () => {
    secure();
    const getUserMedia = vi.fn();
    vi.stubGlobal("navigator", {
      permissions: { query: async () => ({ state: "granted" }) },
      mediaDevices: { getUserMedia },
    });
    await expect(requestMicPermission()).resolves.toBe("granted");
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("any other failure is unknown, and a stream without tracks is fine", async () => {
    secure();
    vi.stubGlobal("navigator", {
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException("x", "NotFoundError")),
      },
    });
    await expect(requestMicPermission()).resolves.toBe("unknown");
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockResolvedValue({}) } });
    await expect(requestMicPermission()).resolves.toBe("granted");
  });
});

describe("watchMicPermission", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("calls back on every change of the PermissionStatus and stops when unsubscribed", async () => {
    const status = { state: "prompt", onchange: null };
    vi.stubGlobal("navigator", { permissions: { query: async () => status } });
    const cb = vi.fn();
    const stop = watchMicPermission(cb);
    await Promise.resolve();
    await Promise.resolve();
    status.state = "granted";
    status.onchange();
    status.state = "denied";
    status.onchange();
    expect(cb.mock.calls).toEqual([["granted"], ["denied"]]);
    stop();
    expect(status.onchange).toBeNull();
    status.state = "prompt";
    status.onchange?.();
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it("polls every 3 s when the status has no onchange", async () => {
    vi.useFakeTimers();
    const status = { state: "prompt" };
    vi.stubGlobal("navigator", { permissions: { query: async () => status } });
    const cb = vi.fn();
    const stop = watchMicPermission(cb);
    await vi.advanceTimersByTimeAsync(3100);
    expect(cb.mock.calls).toEqual([["prompt"]]);
    status.state = "granted";
    await vi.advanceTimersByTimeAsync(3000);
    expect(cb.mock.calls).toEqual([["prompt"], ["granted"]]);
    stop();
    status.state = "denied";
    await vi.advanceTimersByTimeAsync(9000);
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it("polls (unknown) without the Permissions API, and never throws", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", {});
    const cb = vi.fn();
    const stop = watchMicPermission(cb);
    await vi.advanceTimersByTimeAsync(3100);
    expect(cb).toHaveBeenCalledWith("unknown");
    stop();
    vi.stubGlobal("navigator", {
      permissions: {
        query: () => {
          throw new TypeError("no such permission");
        },
      },
    });
    expect(() => watchMicPermission(() => {})()).not.toThrow();
    vi.stubGlobal("navigator", {
      permissions: { query: () => Promise.reject(new TypeError("x")) },
    });
    const again = vi.fn();
    const stop2 = watchMicPermission(again);
    await vi.advanceTimersByTimeAsync(3100);
    expect(again).toHaveBeenCalledWith("unknown");
    stop2();
  });

  it("a callback that throws does not break the watching", async () => {
    const status = { state: "prompt", onchange: null };
    vi.stubGlobal("navigator", { permissions: { query: async () => status } });
    const stop = watchMicPermission(() => {
      throw new Error("boom");
    });
    await Promise.resolve();
    await Promise.resolve();
    status.state = "granted";
    expect(() => status.onchange()).not.toThrow();
    stop();
  });
});

describe("clipFile", () => {
  it("names the clip by its type", () => {
    expect(clipFile("audio/webm;codecs=opus")).toEqual({
      filename: "speech.webm",
      type: "audio/webm",
    });
    expect(clipFile("audio/mp4")).toEqual({ filename: "speech.m4a", type: "audio/mp4" });
    expect(clipFile("audio/wav")).toEqual({ filename: "speech.wav", type: "audio/wav" });
    expect(clipFile("")).toEqual({ filename: "speech.webm", type: "audio/webm" });
  });
});

describe("hasRecognition: browsers where recognition cannot run", () => {
  it("is false in iOS third-party browsers and in an insecure page", () => {
    giveRecognition();
    expect(hasRecognition()).toBe(true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone) CriOS/120 Mobile Safari" });
    expect(hasRecognition()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone) FxiOS/120" });
    expect(hasRecognition()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/120" });
    expect(hasRecognition()).toBe(true);
    vi.stubGlobal("isSecureContext", false);
    expect(hasRecognition()).toBe(false);
  });
});
