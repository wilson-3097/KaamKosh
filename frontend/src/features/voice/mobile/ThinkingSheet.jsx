import { TITLE_ID } from "@/features/voice/shared.js";
import { useT } from "@/i18n/index.jsx";

// en-thinking: three dots and "Saving…", the sentence that was heard, a plain hint.
const ROW = { display: "flex", alignItems: "center", gap: "12px" };
const DOTS = { display: "flex", gap: "6px" };
const dot = (color) => ({
  width: "10px",
  height: "10px",
  borderRadius: "999px",
  background: color,
});
const TITLE = { fontSize: "20px", fontWeight: "600" };
const HEARD_BOX = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "14px 16px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
};
const HEARD_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const HEARD_TEXT = { fontSize: "18px", lineHeight: "1.5", color: "var(--ink)" };
const HINT = {
  alignSelf: "center",
  fontSize: "16px",
  color: "var(--primary-text)",
  fontWeight: "500",
};

/** The inside of the sheet while the answer is on its way. `heard`: the sentence, or null. */
export default function ThinkingSheet({ heard }) {
  const t = useT();
  return (
    <>
      <div style={ROW} role="status">
        <div style={DOTS} aria-hidden="true">
          <span className="kk-dot" style={dot("var(--primary)")} />
          <span className="kk-dot kk-dot-2" style={dot("var(--primary-light)")} />
          <span className="kk-dot kk-dot-3" style={dot("var(--primary-pale)")} />
        </div>
        <span id={TITLE_ID} style={TITLE}>
          {t("m.voice.thinking")}
        </span>
      </div>
      {heard ? (
        <div style={HEARD_BOX}>
          <span style={HEARD_LABEL}>{t("m.voice.heard")}</span>
          <span style={HEARD_TEXT}>{`“${heard}”`}</span>
        </div>
      ) : null}
      <span style={HINT}>{t("m.voice.thinking.hint")}</span>
    </>
  );
}
