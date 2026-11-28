// The web badge, 24px high. Lifted from en-web-raju-job141 (Completed, Confirmed, Repeat),
// en-web-raju-jobs (New, In progress, Waiting for parts, Late) and en-web-imran-jobs (Paid,
// Pending, Just saved). One string for every tone; the colours come from TONE.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

/** The badge string with the three tone colours filled in, in the artboards' order. */
function badgeStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    height: "24px",
    padding: "0 8px",
    boxSizing: "border-box",
    borderRadius: "6px",
    border: `1px solid ${tone.line}`,
    background: tone.soft,
    color: tone.text,
    fontSize: "13px",
    fontWeight: "600",
    whiteSpace: "nowrap",
  };
}
const BY_TONE = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, badgeStyle(v)]));

// en-web-raju-jobs status cell, en-web-meena-board card row 4: several badges side by side.
const GROUP = { display: "flex", flexWrap: "wrap", gap: "4px" };

/**
 * WBadge({ tone = "neutral", icon, children })
 * tone: "success" | "info" | "warning" | "danger" | "primary" | "neutral".
 * `icon` is an icon name drawn 14px, stroke width 2, in the tone's text colour.
 */
export function WBadge({ tone = "neutral", icon, children }) {
  const key = BY_TONE[tone] ? tone : "neutral";
  return (
    <span data-tone={key} style={BY_TONE[key]}>
      {icon ? <Icon name={icon} size={14} stroke={TONE[key].text} strokeWidth={2} /> : null}
      {children}
    </span>
  );
}

/** WBadgeGroup({ children }): badges that sit together (a status badge and "Late"). */
export function WBadgeGroup({ children }) {
  return <div style={GROUP}>{children}</div>;
}
