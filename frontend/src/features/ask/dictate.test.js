import { afterEach, expect, it } from "vitest";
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
