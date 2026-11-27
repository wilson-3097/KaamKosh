import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readStored, writeStored } from "@/lib/storage.js";
import { STRINGS } from "@/strings/index.js";

const KEY = "kk.lang";
const LanguageContext = createContext(null);

/** The language is a device setting, chosen before login. `lang` is "hi", "en", or null until chosen. */
export function LanguageProvider({ children, initial }) {
  const [lang, setLangState] = useState(() => {
    const stored = initial ?? readStored(KEY);
    return stored === "hi" || stored === "en" ? stored : null;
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

/** `{ lang, setLang }`. `lang` falls back to Hindi for drawing when nothing is chosen yet. */
export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang needs a LanguageProvider");
  return { lang: ctx.lang ?? "hi", chosen: ctx.lang !== null, setLang: ctx.setLang };
}

/** Look a string up. `{name}` in the text is filled from `vars`. An unknown key is returned as is. */
export function translate(lang, key, vars) {
  const text = STRINGS[lang]?.[key] ?? STRINGS.hi[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

/** `t("common.ok")`, `t("jobs.count", { n: 2 })`. */
export function useT() {
  const { lang } = useLang();
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

/**
 * Pick the text for this language out of what the API sent.
 * A `{ hi, en }` pair gives its side; a plain string is shown as returned; null gives "".
 */
export function pickLine(lang, line) {
  if (line === null || line === undefined) return "";
  if (typeof line === "string") return line;
  return line[lang] ?? line.en ?? line.hi ?? "";
}

/** Pick a name field: `customer_hi` on a Hindi screen when the API sent one, else `customer`. */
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
