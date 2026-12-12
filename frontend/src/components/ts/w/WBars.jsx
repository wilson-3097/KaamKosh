// Web bars. Lifted from en-web-imran-hisaab ("Month by month": legend and twin bar chart; "Work by
// type": the bar cell in a table) and en-web-passport (bar cell). Pure divs, no SVG.
const CELL = { display: "flex", alignItems: "center", gap: "10px", minWidth: "160px" };
const TRACK = {
  flex: "1",
  height: "8px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
};
const FILL = { height: "8px", borderRadius: "999px", background: "var(--primary)" };
const CELL_VALUE = {
  width: "72px",
  textAlign: "right",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
};

const CHART = {
  display: "flex",
  gap: "8px",
  borderBottom: "1px solid var(--line-a)",
  paddingBottom: "8px",
};
const MONTH = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "8px",
};
const BARS = { height: "220px", display: "flex", alignItems: "flex-end", gap: "10px" };
const STACK = { display: "flex", flexDirection: "column", alignItems: "center", gap: "4px" };
const EARNED_VALUE = { fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" };
const SPENT_VALUE = { fontSize: "12px", color: "var(--ink-muted)", whiteSpace: "nowrap" };
const BAR = { width: "28px", borderRadius: "6px 6px 2px 2px" };
const EARNED_COLOR = "var(--primary)";
const SPENT_COLOR = "var(--data-orange)";
const MONTH_LABEL = { fontSize: "13px", color: "var(--ink-muted)" };
// The tallest earned bar is 180px; both series share that one scale.
const TALLEST = 180;

const LEGEND = { display: "flex", gap: "16px" };
const LEGEND_ITEM = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const SWATCH = { width: "10px", height: "10px", borderRadius: "3px" };
const SWATCH_COLOR = { primary: "var(--primary)", orange: "var(--data-orange)" };

/** Bar height in px: round(value / maxEarned * 180), never below 0 or above 180. */
export function twinBarHeight(value, maxEarned) {
  if (!(maxEarned > 0) || !(value > 0)) return 0;
  return Math.min(TALLEST, Math.round((value / maxEarned) * TALLEST));
}

/**
 * WBarCell({ pct, value })
 * The money / count cell of a bar table: an 8px track with a teal fill `pct`% wide (0 to 100,
 * the caller's share of the largest value), then the value right-aligned in a 72px slot.
 */
export function WBarCell({ pct, value }) {
  const width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  return (
    <div style={CELL}>
      <div style={TRACK}>
        <div style={{ width, ...FILL }} />
      </div>
      <span style={CELL_VALUE}>{value}</span>
    </div>
  );
}

/**
 * WTwinBarChart({ months })
 * months: [{ key, label, earned, spent, earnedText, spentText }] oldest first (6 on Hisaab).
 * earned / spent are numbers (rupees) for the heights; earnedText / spentText are the labels drawn
 * over the bars (formatted by the caller with money()). spent null: a single bar (a one-measure
 * series draws no second, empty bar).
 */
export function WTwinBarChart({ months }) {
  const maxEarned = Math.max(0, ...months.map((m) => m.earned ?? 0));
  return (
    <div style={CHART}>
      {months.map((m) => (
        <div key={m.key} style={MONTH}>
          <div style={BARS}>
            <div style={STACK}>
              <span style={EARNED_VALUE}>{m.earnedText}</span>
              <div
                data-bar="earned"
                style={{
                  ...BAR,
                  height: `${twinBarHeight(m.earned, maxEarned)}px`,
                  background: EARNED_COLOR,
                }}
              />
            </div>
            {m.spent !== null && m.spent !== undefined ? (
              <div style={STACK}>
                <span style={SPENT_VALUE}>{m.spentText}</span>
                <div
                  data-bar="spent"
                  style={{
                    ...BAR,
                    height: `${twinBarHeight(m.spent, maxEarned)}px`,
                    background: SPENT_COLOR,
                  }}
                />
              </div>
            ) : null}
          </div>
          <span style={MONTH_LABEL}>{m.label}</span>
        </div>
      ))}
    </div>
  );
}

/** WLegend({ items }): items [{ label, color: "primary" | "orange" }], 10px swatches, 13px text. */
export function WLegend({ items }) {
  return (
    <div style={LEGEND}>
      {items.map((item) => (
        <span key={item.label} style={LEGEND_ITEM}>
          <span
            aria-hidden="true"
            style={{ ...SWATCH, background: SWATCH_COLOR[item.color] ?? SWATCH_COLOR.primary }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}
