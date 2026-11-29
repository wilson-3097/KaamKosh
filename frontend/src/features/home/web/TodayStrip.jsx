// The "Today" strip above the four tiles (en-web-meena-home): the server's one-line summary.
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const STRIP = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "12px",
  padding: "14px 18px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const LABEL = { fontSize: "14px", color: "var(--ink-muted)" };
const LINE = { fontSize: "16px", fontWeight: "500" };

/** TodayStrip({ line }): `line` is the sentence of `summary.today.line` in the screen language. */
export default function TodayStrip({ line }) {
  const t = useT();
  return (
    <div style={STRIP}>
      <Icon name="calendar" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
      <span style={LABEL}>{t("date.today")}</span>
      <span style={LINE}>{line}</span>
    </div>
  );
}
