import { useId } from "react";
import { LANG_NAMES, LANGS, useLang, useT } from "@/i18n/index.jsx";

// The "Screen language" row of the account menu: one dropdown that shows the chosen language in its own
// script and lists the five when opened. Switching keeps the menu open.
const LOOK = {
  phone: { gap: "8px", caption: "15px", select: { height: "48px", fontSize: "17px" } },
  web: { gap: "6px", caption: "13px", select: { height: "36px", fontSize: "15px" } },
};

/** ScreenLangSelect({ variant: "phone" | "web" }) */
export function ScreenLangSelect({ variant }) {
  const t = useT();
  const { lang, setLang } = useLang();
  const id = useId();
  const look = LOOK[variant];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: look.gap }}>
      <label
        htmlFor={id}
        style={{ fontSize: look.caption, fontWeight: "600", color: "var(--ink-muted)" }}
      >
        {t("gap.account.screenLang")}
      </label>
      <select
        id={id}
        translate="no"
        value={lang}
        onChange={(event) => setLang(event.target.value)}
        style={{
          ...look.select,
          padding: "0 10px",
          borderRadius: "8px",
          border: "1px solid var(--line-strong)",
          background: "var(--surface)",
          color: "var(--ink)",
          fontFamily: "inherit",
          fontWeight: "500",
          cursor: "pointer",
        }}
      >
        {LANGS.map((code) => (
          <option key={code} value={code} lang={code}>
            {LANG_NAMES[code]}
          </option>
        ))}
      </select>
    </div>
  );
}
