// The language of this device, asked on the first page (sign-up) and offered on the log-in page: each language in
// its own script. Choosing one switches the screen at once. Nothing is asked before the home page any more.
import { LANG_NAMES, LANGS, useLang } from "@/i18n/index.jsx";

const ROW = { display: "flex", flexWrap: "wrap", gap: "8px" };

/** LanguageChoice({ label }): a radio row of the five languages. */
export default function LanguageChoice({ label, grid = false }) {
  const { lang, setLang } = useLang();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      style={grid ? { ...ROW, display: "grid", gridTemplateColumns: "repeat(3, 1fr)" } : ROW}
    >
      {LANGS.map((code) => {
        const on = code === lang;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a button group that reads as radios, drawn as chips
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={on}
            lang={code}
            onClick={() => setLang(code)}
            style={{
              minHeight: "40px",
              padding: "0 14px",
              borderRadius: "999px",
              border: on ? "2px solid var(--primary)" : "1px solid var(--line-strong)",
              background: on ? "var(--primary-soft)" : "transparent",
              color: "var(--ink)",
              fontSize: "15px",
              fontWeight: on ? "600" : "400",
              cursor: "pointer",
            }}
          >
            {LANG_NAMES[code]}
          </button>
        );
      })}
    </div>
  );
}
