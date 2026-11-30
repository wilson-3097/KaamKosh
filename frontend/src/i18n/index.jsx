import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readStored, writeStored } from "@/lib/storage.js";
import { STRINGS } from "@/strings/index.js";

const KEY = "kk.lang";

/** The seven languages, Hindi first. Hindi is the default, English the fallback. */
export const LANGS = ["hi", "en", "kn", "bn", "ta", "mr", "te"];
/** Each language written in its own script, for the pickers. */
export const LANG_NAMES = {
  hi: "हिंदी",
  en: "English",
  kn: "ಕನ್ನಡ",
  bn: "বাংলা",
  ta: "தமிழ்",
  mr: "मराठी",
  te: "తెలుగు",
};
const LanguageContext = createContext(null);

/** The language is a device setting, chosen before login. `lang` is one of LANGS, or null until chosen. */
export function LanguageProvider({ children, initial }) {
  const [lang, setLangState] = useState(() => {
    const stored = initial ?? readStored(KEY);
    return LANGS.includes(stored) ? stored : null;
  });

  useEffect(() => {
    document.documentElement.lang = lang ?? "hi";
  }, [lang]);

  const setLang = useCallback((next) => {
    writeStored(KEY, next);
    setLangState(next);
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Until a language is chosen the browser's: Hindi for a Hindi browser, else English. */
function guess() {
  const tag =
    typeof navigator === "undefined" ? "" : String(navigator.language ?? "").toLowerCase();
  return tag.startsWith("hi") ? "hi" : "en";
}

/** `{ lang, setLang }`. `lang` falls back to Hindi for drawing when nothing is chosen yet. */
export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang needs a LanguageProvider");
  return { lang: ctx.lang ?? guess(), chosen: ctx.lang !== null, setLang: ctx.setLang };
}

const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

/** A key's text and the language it is written in: the screen's own, else English, else Hindi, else the key. */
function lookup(lang, key) {
  const own = STRINGS[lang]?.[key];
  const english = STRINGS.en[key];
  // A Kannada, Bengali, Tamil, Marathi or Telugu text that fills other `{placeholders}` than the English one was written for an
  // older sentence: showing "{n}" on a screen is worse than showing English.
  const stale =
    own !== undefined &&
    english !== undefined &&
    lang !== "hi" &&
    lang !== "en" &&
    holes(own) !== holes(english);
  if (own !== undefined && !stale) return { text: own, lang };
  if (english !== undefined) return { text: english, lang: "en" };
  if (STRINGS.hi[key] !== undefined) return { text: STRINGS.hi[key], lang: "hi" };
  return { text: key, lang };
}

/** Look a string up. `{name}` in the text is filled from `vars`. An unknown key is returned as is. */
export function translate(lang, key, vars) {
  const { text } = lookup(lang, key);
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/** The language `translate` answers in: `lang`, or English or Hindi when `lang` has no text for the key. */
export function keyLang(lang, key) {
  return lookup(lang, key).lang;
}

/** `t("common.ok")`, `t("jobs.count", { n: 2 })`. */
export function useT() {
  const { lang } = useLang();
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

/**
 * Pick the text for this language out of what the API sent.
 * A `{ hi, en, kn?, bn?, ta?, mr?, te? }` line gives its side, else English, else Hindi; a plain string is shown as returned; null gives "".
 */
export function pickLine(lang, line) {
  if (line === null || line === undefined) return "";
  if (typeof line === "string") return line;
  return line[lang] ?? line.en ?? line.hi ?? "";
}

/** The language `pickLine` gave its text in, for a voice that must read a text in its own language. */
export function lineLang(lang, line) {
  if (line === null || typeof line !== "object") return lang;
  if (line[lang] != null) return lang;
  return line.en != null ? "en" : "hi";
}

/** Pick a name field: `customer_hi` on a Hindi screen when the API sent one, else `customer`; other languages use the stored field. */
export function pickField(lang, record, field) {
  if (!record) return "";
  if (lang === "hi") return record[`${field}_hi`] ?? record[field] ?? "";
  return record[field] ?? "";
}

/** `{ line(pair), field(record, "customer") }` bound to the current language. */
export function usePick() {
  const { lang } = useLang();
  return useMemo(
    () => ({
      line: (pair) => pickLine(lang, pair),
      field: (record, field) => pickField(lang, record, field),
    }),
    [lang],
  );
}
