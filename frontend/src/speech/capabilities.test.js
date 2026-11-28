import { afterEach, describe, expect, it, vi } from "vitest";
import { canRecord, hasRecognition, micPermission, pickEngine } from "@/speech/capabilities.js";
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
