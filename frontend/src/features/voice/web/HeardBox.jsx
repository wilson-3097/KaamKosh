import { HeardText } from "@/components/ts/index.js";
import HeardEdit from "@/features/voice/HeardEdit.jsx";
import { useT } from "@/i18n/index.jsx";

// en-gap-web-held, en-gap-web-receipt: the sentence as heard, what was understood underlined, and
// the legend of the three colours. Black inset in the panel, above the reply.
const BOX = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "12px 14px",
  borderRadius: "12px",
  background: "var(--shell)",
  border: "1px solid var(--shell-line)",
};
const LABEL = { fontSize: "12px", color: "var(--on-shell-muted)" };
const SENTENCE = { fontSize: "15px", lineHeight: "1.8", color: "#ffffff" };
const LEGEND = { display: "flex", gap: "12px" };
const KEY = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const SWATCH = { width: "14px", height: "3px", borderRadius: "2px" };

/**
 * HeardBox({ heard, label })
 * `heard` is `{ text, spans }` as sent (a look's heardSpans), `label` the look's heardLabel
 * ("Heard", "Heard · ಕನ್ನಡ", "Heard · set to தமிழ்"). Draws nothing without text.
 */
export default function HeardBox({ heard, label }) {
  const t = useT();
  if (!heard?.text) return null;
  return (
    <div style={BOX} data-part="heard-box">
      <span style={LABEL}>{label || t("gap.heard")}</span>
      <HeardEdit text={heard.text} dark>
        <HeardText heard={heard} dark style={SENTENCE} />
      </HeardEdit>
      <div style={LEGEND}>
        <span style={KEY}>
          <span aria-hidden="true" style={{ ...SWATCH, background: "var(--primary-light)" }} />
          {t("gap.legend.job")}
        </span>
        <span style={KEY}>
          <span aria-hidden="true" style={{ ...SWATCH, background: "var(--data-blue)" }} />
          {t("gap.legend.customer")}
        </span>
        <span style={KEY}>
          <span aria-hidden="true" style={{ ...SWATCH, background: "var(--data-yellow)" }} />
          {t("gap.legend.money")}
        </span>
      </div>
    </div>
  );
}
