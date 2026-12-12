// The empty answer of a filtered list (en-gap-web-filter-empty): the display title, one line and
// Clear filters. The tab counts above stay the whole shop's.
import { DISPLAY } from "@/components/ts/tokens.js";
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
  fontFamily: DISPLAY,
  fontSize: "40px",
  lineHeight: "44px",
  color: "var(--ink-display)",
};
const LINE = { fontSize: "15px", color: "var(--ink-muted)" };

/**
 * NoJobsMatch({ onClear, q, filter })
 * The shop passes only `onClear`. The solo list passes `q` (the search words, "" for none) and `filter`
 * (the word of the active pill, "" for none): the R3 words, and Clear search only when there is a search.
 */
export default function NoJobsMatch({ onClear, q, filter = "" }) {
  const t = useT();
  const solo = q !== undefined;
  let title = t("gap.jw.empty.title");
  let line = t("gap.jw.empty.line");
  if (solo) {
    title = t("r3.jobs.noMatchTitle");
    if (!q) line = t("w.solo.noMatch");
    else line = filter ? t("r3.jobs.noMatchIn", { q, filter }) : t("r3.jobs.noMatch", { q });
  }
  return (
    <div style={BOX}>
      <span style={TITLE}>{title}</span>
      <span style={LINE}>{line}</span>
      {solo && !q ? null : (
        <WButton variant="primary" icon="x" onClick={onClear}>
          {solo ? t("r3.jobs.clear") : t("gap.jw.empty.clear")}
        </WButton>
      )}
    </div>
  );
}
