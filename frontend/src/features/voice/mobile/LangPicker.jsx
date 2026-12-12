import { Icon } from "@/components/ts/Icon.jsx";

// en-gap-lang-sheet: the chip beside the mic.
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "40px",
  padding: "0 12px",
  borderRadius: "999px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  textDecoration: "none",
  cursor: "pointer",
};

/** The chip that shows the language the person speaks in ("ಕನ್ನಡ ▾") and opens the picker. */
export function LangChip({ name, label, onClick }) {
  return (
    <button type="button" aria-label={label} style={CHIP} onClick={onClick}>
      <Icon name="languages" size={16} stroke="var(--ink)" strokeWidth={1.75} />
      {name}
      <Icon name="chevron-down" size={12} stroke="var(--ink)" strokeWidth={2.5} />
    </button>
  );
}
