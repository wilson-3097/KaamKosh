// The two ways pending money is announced on a phone. Near-duplicates, kept apart: the amber
// banner (en-imran-jobs, en-meena-home) and the white row with a disc (en-imran-hisaab).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { useLang } from "@/i18n/index.jsx";
import { jobsCount, money, moneyJobs } from "@/lib/format.js";

// en-imran-jobs, en-meena-home: one slim amber line above a list.
const BANNER = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  minHeight: "44px",
  padding: "0 12px",
  boxSizing: "border-box",
  borderRadius: "999px",
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
  textDecoration: "none",
  color: "var(--ink)",
  whiteSpace: "nowrap",
};
const BANNER_LABEL = {
  flex: "1",
  minWidth: "0",
  fontSize: "15px",
  fontWeight: "500",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
const BANNER_VALUE = { fontSize: "15px", fontWeight: "600", fontVariantNumeric: "tabular-nums" };

// en-imran-hisaab.
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 16px",
  borderRadius: "12px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  textDecoration: "none",
  color: "var(--ink)",
};
const ROW_DISC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "36px",
  height: "36px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
};
const ROW_TEXT = { flex: "1", display: "flex", flexDirection: "column", gap: "2px" };
const ROW_LABEL = { fontSize: "15px", color: "var(--ink-muted)" };
const ROW_METRIC = {
  fontSize: "20px",
  lineHeight: "28px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  fontVariantNumeric: "tabular-nums",
};
const ROW_COUNT = { fontSize: "15px", color: "var(--ink-muted)" };

/**
 * MPendingBanner({ to, state, label, amount, jobs, pad: "12px 16px"|"14px 16px" }): the amber
 * link above a list. `label` is the page's own word ("Pending money"); `amount` is rupees and
 * `jobs` a count, drawn as "₹1,450 · 2 jobs". pad "14px 16px" is the manager's Home.
 */
export function MPendingBanner({ to, state, label, amount, jobs, pad = "12px 16px", ...rest }) {
  const { lang } = useLang();
  return (
    <Link {...rest} to={to} state={state} data-part="pending-banner" data-pad={pad} style={BANNER}>
      <Icon name="clock" size={18} stroke="var(--warning-text)" strokeWidth={1.75} />
      <span style={BANNER_LABEL}>{label}</span>
      <span style={BANNER_VALUE}>{moneyJobs(lang, amount, jobs)}</span>
      <Icon name="chevron-right" size={16} stroke="var(--ink)" strokeWidth={1.75} />
    </Link>
  );
}

/**
 * MPendingRow({ to, state, label, amount, jobs }): the white link card on Hisaab, with the amber
 * disc, the amount as a 24px figure and the count on the right.
 */
export function MPendingRow({ to, state, label, amount, jobs, ...rest }) {
  const { lang } = useLang();
  return (
    <Link
      {...rest}
      to={to}
      state={state}
      data-part="pending-row"
      className="kk-hover-surface"
      style={ROW}
    >
      <span style={ROW_DISC}>
        <Icon name="clock" size={18} stroke="var(--warning-text)" strokeWidth={2} />
      </span>
      <div style={ROW_TEXT}>
        <span style={ROW_LABEL}>{label}</span>
        <span style={ROW_METRIC}>{money(amount)}</span>
      </div>
      <span style={ROW_COUNT}>{jobsCount(lang, jobs)}</span>
      <Icon name="chevron-right" size={20} stroke="var(--ink)" strokeWidth={1.75} />
    </Link>
  );
}
