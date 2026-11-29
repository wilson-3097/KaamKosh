// The empty answer of a filtered list (en-gap-web-filter-empty): the serif title, one line and
// Clear filters. The tab counts above stay the whole shop's.
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";

const BOX = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "14px",
  padding: "72px 24px",
  borderRadius: "16px",
  background: "var(--primary-mist)",
  textAlign: "center",
};
const TITLE = {
  fontFamily: "'Instrument Serif', 'Iowan Old Style', Georgia, serif",
  fontSize: "40px",
  lineHeight: "44px",
  color: "var(--ink-display)",
};
const LINE = { fontSize: "15px", color: "var(--ink-muted)" };

/** NoJobsMatch({ onClear }) */
export default function NoJobsMatch({ onClear }) {
  const t = useT();
  return (
    <div style={BOX}>
      <span style={TITLE}>{t("gap.jw.empty.title")}</span>
      <span style={LINE}>{t("gap.jw.empty.line")}</span>
      <WButton variant="primary" icon="x" onClick={onClear}>
        {t("gap.jw.empty.clear")}
      </WButton>
    </div>
  );
}
