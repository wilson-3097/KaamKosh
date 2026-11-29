import { useEffect, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Popover } from "@/components/ts/Popover.jsx";
import { useT } from "@/i18n/index.jsx";

// en-gap-web-lang-popover, en-gap-web-lang-heard: "I speak in", a chip with the language's own name,
// and the five rows it opens on the web.
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "40px",
  padding: "0 12px",
  borderRadius: "999px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  textDecoration: "none",
  cursor: "pointer",
};
const MENU = {
  position: "absolute",
  top: "46px",
  right: "0",
  zIndex: "3",
  width: "280px",
  padding: "12px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  color: "var(--ink)",
};
const MENU_TITLE = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" };
const ROWS = {
  margin: "0",
  padding: "0",
  border: "0",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "40px",
  padding: "2px 10px",
  borderRadius: "8px",
  cursor: "pointer",
  border: "1px solid var(--line)",
  background: "var(--surface)",
};
const ROW_ON = { ...ROW, border: "1px solid var(--primary)", background: "var(--primary-soft)" };
const RADIO = { width: "16px", height: "16px", accentColor: "var(--primary)" };
const ROW_NAME = { flex: "1", fontSize: "15px", fontWeight: "500", color: "var(--ink)" };
const ROW_SUB = { fontSize: "12px", color: "var(--ink-muted)" };
const NOTE = { fontSize: "12px", lineHeight: "1.45", color: "var(--ink-muted)" };

/**
 * LangChip({ name, onClick, buttonRef })
 * The chip: languages icon, the chosen language in its own script, a small down arrow. `name` is
 * the language's own name (row.name).
 */
export function LangChip({ name, onClick, buttonRef, expanded }) {
  const t = useT();
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={t("gap.vw.chip", { lang: name })}
      aria-haspopup="dialog"
      aria-expanded={expanded === undefined ? undefined : expanded}
      data-part="lang-chip"
      className="kk-hover-dark"
      style={CHIP}
      onClick={onClick}
    >
      <Icon name="languages" size={16} stroke="#ffffff" strokeWidth={1.75} />
      {name}
      <Icon name="chevron-down" size={12} stroke="#ffffff" strokeWidth={2.5} />
    </button>
  );
}

/**
 * LangPopover({ open, onClose, anchorRef, rows, value, onPick })
 * The five choices as radio rows (the first line in the language's own script, the second its name
 * in the screen's language), and the note that replies stay in Hindi or English. Picking one saves
 * it and closes the layer.
 */
export function LangPopover({ open, onClose, anchorRef, rows, value, onPick }) {
  const t = useT();
  const fieldset = useRef(null);
  // The keyboard starts on the chosen row.
  useEffect(() => {
    if (open) fieldset.current?.querySelector("input:checked")?.focus({ preventScroll: true });
  }, [open]);
  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      role="dialog"
      aria-label={t("gap.speechLang.title")}
      style={MENU}
    >
      <span style={MENU_TITLE}>{t("gap.speechLang.title")}</span>
      <fieldset ref={fieldset} style={ROWS}>
        {rows.map((row) => (
          <label key={row.code} style={row.code === value ? ROW_ON : ROW}>
            <input
              type="radio"
              name="speech-lang"
              value={row.code}
              checked={row.code === value}
              onChange={() => onPick(row.code)}
              style={RADIO}
            />
            <span style={ROW_NAME}>{row.name}</span>
            <span style={ROW_SUB}>{t(`gap.speechLang.${row.code}`)}</span>
          </label>
        ))}
      </fieldset>
      <span style={NOTE}>{t("gap.speechLang.note")}</span>
    </Popover>
  );
}
