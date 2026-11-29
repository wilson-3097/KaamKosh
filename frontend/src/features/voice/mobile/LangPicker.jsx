import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { useT } from "@/i18n/index.jsx";

// en-gap-lang-sheet: the chip beside the mic, the five rows and the Done button.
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
const TITLE = { margin: "0", fontSize: "22px", fontWeight: "600" };
const LIST = {
  margin: "0",
  padding: "0",
  border: "0",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};
const row = (on) => ({
  display: "flex",
  alignItems: "center",
  gap: "12px",
  minHeight: "52px",
  padding: "4px 14px",
  borderRadius: "10px",
  cursor: "pointer",
  border: on ? "2px solid var(--primary)" : "1px solid var(--line)",
  background: on ? "var(--primary-soft)" : "var(--surface)",
});
const RADIO = { width: "18px", height: "18px", accentColor: "var(--primary)" };
const NAME = { flex: "1", fontSize: "18px", fontWeight: "500" };
const SECOND = { fontSize: "14px", color: "var(--ink-muted)" };
const NOTE = { fontSize: "15px", lineHeight: "1.45", color: "var(--ink-muted)" };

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

/**
 * The inside of the "I speak in" sheet: title, the five rows (each in its own script, the
 * language's name in the screen's language beside it), the note and Done. Props: rows
 * ([{ code, name }]), current, onChoose(code), onDone().
 */
export function LangPickerBody({ rows, current, onChoose, onDone }) {
  const t = useT();
  return (
    <>
      <h2 id="speech-lang-title" style={TITLE}>
        {t("gap.speechLang.title")}
      </h2>
      <fieldset style={LIST} aria-labelledby="speech-lang-title">
        {rows.map((item) => (
          <label key={item.code} style={row(item.code === current)}>
            <input
              type="radio"
              name="speech-lang"
              value={item.code}
              checked={item.code === current}
              onChange={() => onChoose(item.code)}
              style={RADIO}
            />
            <span lang={item.code} style={NAME}>
              {item.name}
            </span>
            <span style={SECOND}>{t(`gap.speechLang.${item.code}`)}</span>
          </label>
        ))}
      </fieldset>
      <span style={NOTE}>{`${t("gap.speechLang.note")} ${t("gap.speechLang.device")}`}</span>
      <div style={{ display: "flex" }}>
        <MButton variant="primary" size="56" flex icon="check" onClick={onDone}>
          {t("gap.speechLang.done")}
        </MButton>
      </div>
    </>
  );
}
