import { useId } from "react";
import { useT } from "@/i18n/index.jsx";
import { useSpeechLang } from "@/speech/speechLang.js";

// en-gap-lang-menu (phone) and en-gap-web-lang-menu (web): the "I speak in" group of the account
// menu. Five rows in their own scripts, the chosen one tinted, and the hint under them.
const SELECT = {
  padding: "0 10px",
  borderRadius: "8px",
  border: "1px solid var(--line-strong)",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontWeight: "500",
  cursor: "pointer",
};
const SELECT_PHONE = { ...SELECT, height: "48px", fontSize: "17px" };
const SELECT_WEB = { ...SELECT, height: "36px", fontSize: "15px" };
const LOOK = {
  phone: {
    block: { display: "flex", flexDirection: "column", gap: "8px" },
    title: { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" },
    select: SELECT_PHONE,
    note: { fontSize: "14px", lineHeight: "1.45", color: "var(--ink-muted)" },
  },
  web: {
    block: { display: "flex", flexDirection: "column", gap: "6px" },
    title: { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" },
    select: SELECT_WEB,
    note: { fontSize: "12px", lineHeight: "1.45", color: "var(--ink-muted)" },
  },
};

/**
 * SpeechLangPicker({ variant: "phone" | "web" }): the language of the voice, a device setting
 * (kept in the browser, never on the server). Drawn only when the server has speech to listen with.
 * One dropdown: the chosen language in its own script, the five when opened.
 */
export default function SpeechLangPicker({ variant = "phone" }) {
  const t = useT();
  const { speechLang, setSpeechLang, rows, visible } = useSpeechLang();
  const id = useId();
  if (!visible) return null;
  const look = LOOK[variant] ?? LOOK.phone;
  return (
    <div data-part="speech-lang" style={look.block}>
      <label htmlFor={id} style={look.title}>
        {t("gap.speechLang.title")}
      </label>
      <select
        id={id}
        value={speechLang}
        onChange={(event) => setSpeechLang(event.target.value)}
        style={look.select}
      >
        {rows.map((row) => (
          <option key={row.code} value={row.code} lang={row.code}>
            {row.name} · {t(`gap.speechLang.${row.code}`)}
          </option>
        ))}
      </select>
      <span style={look.note}>{t("gap.speechLang.note")}</span>
    </div>
  );
}
