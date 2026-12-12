import { describe, expect, it } from "vitest";
import { STRINGS } from "./index.js";

// Kannada, Bengali and Tamil live in ./locales. A key the English files gain must be added there too (the
// "has every English key" check), or listed in NEUTRAL below when the same text is right in every language.
// `npm run i18n:report -w frontend` lists what is still untranslated. Text is a draft, needs native review.
const OWN = { kn: /\p{Script=Kannada}/u, bn: /\p{Script=Bengali}/u, ta: /\p{Script=Tamil}/u };
const INDIC =
  /[\p{Script=Devanagari}\p{Script=Kannada}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Oriya}]/u;
// Same text in every language: placeholders only, codes, symbols, and the Hinglish questions a speaker is
// shown as examples to say or type (the parser reads those words). Language names are the lang.* keys.
const NEUTRAL = new Set([
  "w.hisaab.earned.hintNoAvg",
  "w.hisaab.tech.sub",
  "w.shop.subtitle",
  "w.start.teamCodePlaceholder",
  "w.start.hero.head3",
  "voice.kbd.slash",
  "voice.kbd.space",
  "voice.kbd.undo",
  "voice.kbd.undoMac",
  "r3.language.amt",
  ...Object.keys(STRINGS.en).filter((key) => /^ask\.ex\..*\.q$/.test(key) || /^lang\./.test(key)),
]);
const NATIVE_DIGIT = /(?![0-9])\p{Nd}/u;

describe.each(Object.keys(OWN))("%s strings", (lang) => {
  const entries = Object.entries(STRINGS[lang]);

  it("has a translation table", () => {
    expect(entries.length).toBeGreaterThan(100);
  });

  it("has every key the English files have", () => {
    const missing = Object.keys(STRINGS.en).filter(
      (key) => !NEUTRAL.has(key) && !(key in STRINGS[lang]),
    );
    expect(missing).toEqual([]);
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

describe("hi strings", () => {
  it("has every key the English files have", () => {
    const missing = Object.keys(STRINGS.en).filter(
      (key) => !NEUTRAL.has(key) && !(key in STRINGS.hi),
    );
    expect(missing).toEqual([]);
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
