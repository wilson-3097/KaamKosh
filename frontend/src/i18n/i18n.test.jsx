// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { STRINGS } from "@/strings/index.js";
import {
  keyLang,
  LANG_NAMES,
  LANGS,
  LanguageProvider,
  lineLang,
  pickField,
  pickLine,
  translate,
  useLang,
} from "./index.jsx";

afterEach(cleanup);

function Show() {
  const { lang, chosen } = useLang();
  return <output data-testid="l">{`${lang}|${chosen}`}</output>;
}

describe("LanguageProvider", () => {
  it("lists seven languages, each named in its own script", () => {
    expect(LANGS).toEqual(["hi", "en", "kn", "bn", "ta", "mr", "te"]);
    expect(LANG_NAMES).toEqual({
      hi: "हिंदी",
      en: "English",
      kn: "ಕನ್ನಡ",
      bn: "বাংলা",
      ta: "தமிழ்",
      mr: "मराठी",
      te: "తెలుగు",
    });
  });

  for (const code of ["hi", "en", "kn", "bn", "ta", "mr", "te"]) {
    it(`accepts ${code} and sets the document language`, () => {
      render(
        <LanguageProvider initial={code}>
          <Show />
        </LanguageProvider>,
      );
      expect(screen.getByTestId("l").textContent).toBe(`${code}|true`);
      expect(document.documentElement.lang).toBe(code);
    });
  }

  it("rejects an unknown code", () => {
    render(
      <LanguageProvider initial="fr">
        <Show />
      </LanguageProvider>,
    );
    expect(screen.getByTestId("l").textContent).toBe("en|false"); // the browser's language, English in jsdom
  });
});

describe("pickLine", () => {
  const line = { hi: "हाँ", en: "Yes", kn: "ಹೌದು" };
  it("picks the language, then English, then Hindi", () => {
    expect(pickLine("kn", line)).toBe("ಹೌದು");
    expect(pickLine("ta", line)).toBe("Yes");
    expect(pickLine("ta", { hi: "हाँ" })).toBe("हाँ");
    expect(pickLine("ta", {})).toBe("");
  });
  it("passes a string through and turns null into empty", () => {
    expect(pickLine("bn", "as is")).toBe("as is");
    expect(pickLine("bn", null)).toBe("");
    expect(pickLine("bn", undefined)).toBe("");
  });
});

// These tests make up their own keys: nothing here depends on the words of any screen, so the Hindi and
// English files can change freely.
const KEY = "zz.test";
afterEach(() => {
  for (const lang of LANGS) delete STRINGS[lang][KEY];
});

describe("lineLang and keyLang: the language a text was really picked in", () => {
  it("is the screen's language when the line has it, else English, else Hindi", () => {
    expect(lineLang("kn", { hi: "हाँ", en: "Yes", kn: "ಹೌದು" })).toBe("kn");
    expect(lineLang("kn", { hi: "हाँ", en: "Yes" })).toBe("en");
    expect(lineLang("kn", { hi: "हाँ" })).toBe("hi");
    expect(lineLang("hi", { hi: "हाँ", en: "Yes" })).toBe("hi");
    expect(lineLang("ta", "as is")).toBe("ta");
    expect(lineLang("ta", null)).toBe("ta");
  });
  it("says English for a key a language lacks, Hindi when English lacks it too", () => {
    STRINGS.hi[KEY] = "हाँ";
    STRINGS.en[KEY] = "Yes";
    STRINGS.ta[KEY] = "ஆம்";
    expect(keyLang("ta", KEY)).toBe("ta");
    expect(keyLang("hi", KEY)).toBe("hi");
    expect(keyLang("kn", KEY)).toBe("en");
    expect(keyLang("xx", KEY)).toBe("en");
    delete STRINGS.en[KEY];
    expect(keyLang("kn", KEY)).toBe("hi");
  });
});

describe("translate", () => {
  it("fills placeholders in every language", () => {
    for (const lang of LANGS) STRINGS[lang][KEY] = "n={n}";
    for (const lang of LANGS) expect(translate(lang, KEY, { n: 7 })).toBe("n=7");
  });
  it("falls back to English, then Hindi, then the key", () => {
    expect(translate("kn", "no.such.key")).toBe("no.such.key");
    STRINGS.en[KEY] = "Yes";
    STRINGS.hi[KEY] = "हाँ";
    expect(translate("xx", KEY)).toBe("Yes"); // unknown language: English
    STRINGS.ta[KEY] = "ஆம்";
    expect(translate("ta", KEY)).toBe("ஆம்");
  });

  describe("a key one language lacks, or has for an older sentence", () => {
    it("shows English, not the key, when Kannada has no text", () => {
      STRINGS.en[KEY] = "Only English";
      STRINGS.hi[KEY] = "सिर्फ हिंदी";
      expect(translate("kn", KEY)).toBe("Only English");
      expect(translate("hi", KEY)).toBe("सिर्फ हिंदी");
    });

    it("shows Hindi when English has no text either", () => {
      STRINGS.hi[KEY] = "सिर्फ हिंदी";
      expect(translate("ta", KEY)).toBe("सिर्फ हिंदी");
    });

    it("shows English when the Tamil text fills other {placeholders} than the English one", () => {
      STRINGS.en[KEY] = "{count} jobs";
      STRINGS.ta[KEY] = "{n} வேலைகள்";
      expect(translate("ta", KEY, { count: 3, n: 3 })).toBe("3 jobs");
    });

    it("keeps a Kannada text whose {placeholders} match, in any order", () => {
      STRINGS.en[KEY] = "{name} owes {amount}";
      STRINGS.kn[KEY] = "{amount} ಬಾಕಿ {name}";
      expect(translate("kn", KEY, { name: "Raju", amount: "₹5" })).toBe("₹5 ಬಾಕಿ Raju");
    });

    it("does not second-guess Hindi or English", () => {
      STRINGS.en[KEY] = "{a} and {b}";
      STRINGS.hi[KEY] = "{a} और";
      expect(translate("hi", KEY, { a: 1, b: 2 })).toBe("1 और");
    });
  });
});

describe("pickField", () => {
  it("uses the _hi field only for Hindi", () => {
    const rec = { customer: "Raju", customer_hi: "राजू" };
    expect(pickField("hi", rec, "customer")).toBe("राजू");
    for (const lang of ["en", "kn", "bn", "ta"])
      expect(pickField(lang, rec, "customer")).toBe("Raju");
  });
});
