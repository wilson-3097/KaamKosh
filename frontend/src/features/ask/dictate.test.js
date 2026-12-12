import { afterEach, expect, it, vi } from "vitest";
import { micHeld } from "@/features/voice/micHold.js";
import { dictate } from "./dictate.js";

afterEach(() => {
  delete window.webkitSpeechRecognition;
});

it("listens in the screen's language, so English said on an English screen is written in English", () => {
  const langs = [];
  window.webkitSpeechRecognition = class {
    start() {
      langs.push(this.lang);
    }
    stop() {}
    abort() {}
  };
  for (const lang of ["en", "hi"]) {
    const d = dictate({ kind: "recognition", lang });
    d.result.catch(() => {});
    d.cancel();
  }
  expect(langs).toEqual(["en-IN", "hi-IN"]);
});

it("a limited transcribe (no speech service) rejects as unsupported, so the screen says to type", async () => {
  vi.resetModules();
  vi.doMock("@/api", () => ({ api: { transcribe: async () => ({ text: "", limited: true }) } }));
  vi.doMock("@/speech/recorder.js", () => ({
    start: () => ({
      result: Promise.resolve({ blob: new Blob(["x"]), filename: "a.webm", type: "audio/webm" }),
      stop: async () => {},
      cancel: () => {},
    }),
  }));
  const { dictate: fresh } = await import("./dictate.js");
  await expect(fresh({ kind: "recorder" }).result).rejects.toMatchObject({ code: "unsupported" });
  vi.doUnmock("@/api");
  vi.doUnmock("@/speech/recorder.js");
});

it("holds the microphone while it records, so the wake listener stands aside, and lets go after", async () => {
  let finish = () => {};
  window.webkitSpeechRecognition = class {
    start() {}
    stop() {
      finish();
    }
    abort() {}
  };
  const d = dictate({ kind: "recognition", lang: "en" });
  expect(micHeld()).toBe(true);
  finish = () => {};
  d.cancel();
  await d.result.catch(() => {});
  expect(micHeld()).toBe(false);
});
