import { useId } from "react";
import { useT } from "@/i18n/index.jsx";
import { useSpeechLang } from "@/speech/speechLang.js";

// en-gap-lang-menu (phone) and en-gap-web-lang-menu (web): the "I speak in" group of the account
// menu. Five rows in their own scripts, the chosen one tinted, and the hint under them.
const LOOK = {
  phone: {
    block: { display: "flex", flexDirection: "column", gap: "8px" },
    title: { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" },
    rows: {
      margin: "0",
      padding: "0",
      border: "0",
      display: "flex",
      flexDirection: "column",
      gap: "8px",
    },
    row: {
      display: "flex",
      alignItems: "center",
      gap: "12px",
      minHeight: "52px",
      padding: "4px 14px",
      borderRadius: "10px",
      cursor: "pointer",
      border: "1px solid var(--line)",
      background: "var(--surface)",
    },
    on: { border: "2px solid var(--primary)", background: "var(--primary-soft)" },
    radio: { width: "18px", height: "18px", accentColor: "var(--primary)" },
    name: { flex: "1", fontSize: "18px", fontWeight: "500" },
    sub: { fontSize: "14px", color: "var(--ink-muted)" },
    note: { fontSize: "14px", lineHeight: "1.45", color: "var(--ink-muted)" },
  },
  web: {
    block: { display: "flex", flexDirection: "column", gap: "6px" },
    title: { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" },
    rows: {
      margin: "0",
      padding: "0",
      border: "0",
      display: "flex",
      flexDirection: "column",
      gap: "6px",
    },
    row: {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      minHeight: "40px",
      padding: "2px 10px",
      borderRadius: "8px",
      cursor: "pointer",
      border: "1px solid var(--line)",
      background: "var(--surface)",
    },
    on: { border: "1px solid var(--primary)", background: "var(--primary-soft)" },
    radio: { width: "16px", height: "16px", accentColor: "var(--primary)" },
    name: { flex: "1", fontSize: "15px", fontWeight: "500", color: "var(--ink)" },
    sub: { fontSize: "12px", color: "var(--ink-muted)" },
    note: { fontSize: "12px", lineHeight: "1.45", color: "var(--ink-muted)" },
  },
};

/**
 * SpeechLangPicker({ variant: "phone" | "web" }): the language of the voice, a device setting
 * (kept in the browser, never on the server). Drawn only when the server has speech to listen with.
 */
export default function SpeechLangPicker({ variant = "phone" }) {
  const t = useT();
  const { speechLang, setSpeechLang, rows, visible } = useSpeechLang();
  const groupName = useId();
  if (!visible) return null;
  const look = LOOK[variant] ?? LOOK.phone;
  return (
    <div data-part="speech-lang" style={look.block}>
      <span style={look.title}>{t("gap.speechLang.title")}</span>
      <fieldset aria-label={t("gap.speechLang.title")} style={look.rows}>
        {rows.map((row) => {
          const on = speechLang === row.code;
          return (
            <label key={row.code} style={on ? { ...look.row, ...look.on } : look.row}>
              <input
                type="radio"
                name={groupName}
                value={row.code}
                checked={on}
                onChange={() => setSpeechLang(row.code)}
                style={look.radio}
              />
              <span lang={row.code} style={look.name}>
                {row.name}
              </span>
              <span style={look.sub}>{t(`gap.speechLang.${row.code}`)}</span>
            </label>
          );
        })}
      </fieldset>
      <span style={look.note}>{t("gap.speechLang.note")}</span>
    </div>
  );
}
