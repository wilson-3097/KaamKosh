import { describe, expect, it } from "vitest";
import { STRINGS } from "./index.js";

// Kannada, Bengali and Tamil live in ./locales. These checks look only at those files, so nothing the
// Hindi and English files gain or lose (a new screen, a reworded sentence) can turn them red: a key a
// language lacks shows English. `npm run i18n:report -w frontend` lists what is still untranslated.
const OWN = { kn: /\p{Script=Kannada}/u, bn: /\p{Script=Bengali}/u, ta: /\p{Script=Tamil}/u };
const INDIC =
  /[\p{Script=Devanagari}\p{Script=Kannada}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Oriya}]/u;
const NATIVE_DIGIT = /(?![0-9])\p{Nd}/u;

describe.each(Object.keys(OWN))("%s strings", (lang) => {
  const entries = Object.entries(STRINGS[lang]);

  it("has a translation table", () => {
    expect(entries.length).toBeGreaterThan(100);
  });

  it("has no empty text", () => {
    const empty = entries.filter(([, text]) => typeof text !== "string" || text.trim() === "");
    expect(empty.map(([key]) => key)).toEqual([]);
  });

  it("is written in its own script, with no other Indian script mixed in", () => {
    const wrong = entries.filter(([, text]) =>
      [...text].some((ch) => INDIC.test(ch) && !OWN[lang].test(ch)),
    );
    expect(wrong.map(([key]) => key)).toEqual([]);
    const noScript = entries.filter(([, text]) => !OWN[lang].test(text));
    expect(noScript.map(([key]) => key)).toEqual([]);
  });

  it("writes numbers with the digits 0 to 9", () => {
    const native = entries.filter(([, text]) => NATIVE_DIGIT.test(text));
    expect(native.map(([key]) => key)).toEqual([]);
  });
});

describe("the language names", () => {
  it("are the same text in every language", () => {
    for (const lang of ["hi", "en", "kn", "bn", "ta"]) {
      const texts = ["lang.kn", "lang.bn", "lang.ta"].map(
        (key) => STRINGS[lang][key] ?? STRINGS.en[key],
      );
      expect(texts).toEqual(["ಕನ್ನಡ", "বাংলা", "தமிழ்"]);
    }
  });
});
