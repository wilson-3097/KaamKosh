// Web figures. Lifted from en-web-imran-hisaab (stat group: four tiles with tone icon chips and a
// hint line, the last one a link), en-web-raju-job141 (tiles with a label only and text values
// drawn at 20px), en-web-meena-home (danger and info chips) and en-web-imran-jobs / en-web-imran-
// customer (the small label + 22px value pair).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const GROUP = {
  display: "flex",
  flexWrap: "wrap",
  border: "1px solid var(--line-a)",
  borderRadius: "12px",
  background: "var(--surface)",
};
// The same string on a <div> and on an <a> (a link tile keeps the text colour).
const TILE = {
  flex: "1 1 180px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "18px 20px",
  textDecoration: "none",
  color: "inherit",
  minWidth: "0",
};
const LABEL = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--ink-muted)",
};
// content-box: 28px + 1px border = 30px.
function chipStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "28px",
    height: "28px",
    borderRadius: "8px",
    background: tone.soft,
    border: `1px solid ${tone.line}`,
  };
}
const CHIP_BY = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, chipStyle(v)]));
const VALUE = {
  fontSize: "28px",
  lineHeight: "34px",
  fontWeight: "600",
  letterSpacing: "-0.01em",
  color: "var(--ink)",
  fontVariantNumeric: "tabular-nums",
};
// en-web-raju-job141: words and dates sit at 20px inside the 34px value line.
const VALUE_SMALL = { fontSize: "20px" };
const SUB = { fontSize: "13px", color: "var(--ink-subtle)" };
const DIVIDER = { width: "0", alignSelf: "stretch", borderLeft: "1px dashed var(--line-a)" };

const MINI = { display: "flex", flexDirection: "column", gap: "2px" };
const MINI_LABEL = { fontSize: "13px", color: "var(--ink-muted)" };
const MINI_VALUE = { fontSize: "22px", fontWeight: "600" };

/** WStatGroup({ children }): the bordered wrapping strip; put a WStatDivider between tiles. */
export function WStatGroup({ children }) {
  return <div style={GROUP}>{children}</div>;
}

/** WStatDivider(): the dashed 1px rule between two tiles (a zero-width flex item). */
export function WStatDivider() {
  return <span aria-hidden="true" style={DIVIDER} />;
}

/**
 * WStatTile({ label, value, sub, icon, tone = "primary", to, small = false })
 * label: the 14px muted line, with a 28px tone chip holding `icon` (16px, width 2) before it
 * when `icon` is given. value: 28/34 tabular figure; `small` wraps it in a 20px span (words and
 * dates). sub: optional 13px hint under the value. to: the tile becomes a router <Link>.
 */
export function WStatTile({ label, value, sub, icon, tone = "primary", to, small = false }) {
  const key = CHIP_BY[tone] ? tone : "primary";
  const inside = (
    <>
      <span style={LABEL}>
        {icon ? (
          <span data-tone={key} style={CHIP_BY[key]}>
            <Icon name={icon} size={16} stroke={TONE[key].text} strokeWidth={2} />
          </span>
        ) : null}
        {label}
      </span>
      <span style={VALUE}>{small ? <span style={VALUE_SMALL}>{value}</span> : value}</span>
      {sub !== undefined && sub !== null ? <span style={SUB}>{sub}</span> : null}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} style={TILE}>
        {inside}
      </Link>
    );
  }
  return <div style={TILE}>{inside}</div>;
}

/** WMiniStat({ label, value }): 13px muted label over a 22px figure (This month, From Sharma ji). */
export function WMiniStat({ label, value }) {
  return (
    <div style={MINI}>
      <span style={MINI_LABEL}>{label}</span>
      <span style={MINI_VALUE}>{value}</span>
    </div>
  );
}
