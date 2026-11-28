// The bar rows of Hisaab and the passport. Lifted from en-imran-hisaab (56px month label),
// en-meena-hisaab (80px month label) and en-raju-passport (a rank row with no amount).

const RANK = { display: "flex", flexDirection: "column", gap: "6px" };
const RANK_HEAD = { display: "flex", alignItems: "baseline", gap: "8px" };
const RANK_LABEL = { flex: "1", fontSize: "16px", fontWeight: "500" };
const RANK_COUNT = { fontSize: "16px", color: "var(--ink-muted)" };
const RANK_AMOUNT = { fontSize: "16px", fontWeight: "600", width: "84px", textAlign: "right" };
const RANK_TRACK = { height: "10px", borderRadius: "999px", background: "var(--surface-subtle)" };
const RANK_FILL = { height: "10px", borderRadius: "999px", background: "var(--primary)" };

const MONTH = { display: "flex", alignItems: "center", gap: "10px" };
// en-imran-hisaab (solo).
const MONTH_LABEL_56 = { flex: "none", width: "56px", fontSize: "16px", color: "var(--ink-muted)" };
// en-meena-hisaab (shop).
const MONTH_LABEL_80 = { flex: "none", width: "80px", fontSize: "16px", color: "var(--ink-muted)" };
const MONTH_BARS = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
const MONTH_LINE = { display: "flex", alignItems: "center", gap: "8px" };
const MONTH_TRACK = { flex: "1", height: "14px" };
const MONTH_EARNED = { height: "14px", borderRadius: "4px", background: "var(--primary)" };
const MONTH_SPENT = { height: "14px", borderRadius: "4px", background: "var(--data-orange)" };
const MONTH_VALUE = {
  flex: "none",
  width: "76px",
  textAlign: "right",
  fontSize: "16px",
  fontWeight: "500",
  fontVariantNumeric: "tabular-nums",
};

const LEGEND = { display: "flex", gap: "16px" };
const LEGEND_ITEM = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const SWATCH_EARNED = {
  width: "12px",
  height: "12px",
  borderRadius: "3px",
  background: "var(--primary)",
};
const SWATCH_SPENT = {
  width: "12px",
  height: "12px",
  borderRadius: "3px",
  background: "var(--data-orange)",
};

/** A whole per cent from 0 to 100 as a CSS width (the artboards write the bar widths in %). */
function width(pct) {
  const n = Math.round(Number(pct) || 0);
  return `${Math.max(0, Math.min(100, n))}%`;
}

/**
 * MRankBarRow({ label, count, amount, pct }): a name, a grey count ("5 jobs"), an amount in an
 * 84px right-aligned cell and one teal bar `pct` per cent wide. `count` and `amount` are
 * ready-made text. With no amount the 84px cell stays, empty, as the passport draws it.
 */
export function MRankBarRow({ label, count, amount, pct, ...rest }) {
  return (
    <div {...rest} style={RANK}>
      <div style={RANK_HEAD}>
        <span style={RANK_LABEL}>{label}</span>
        <span style={RANK_COUNT}>{count}</span>
        <span data-part="amount" style={RANK_AMOUNT}>
          {amount}
        </span>
      </div>
      <div style={RANK_TRACK}>
        <div data-part="fill" style={{ width: width(pct), ...RANK_FILL }} />
      </div>
    </div>
  );
}

/**
 * MMonthBarRow({ label, labelWidth: "56"|"80", earned, spent, earnedPct, spentPct }): a month
 * with a teal bar (earned) over an orange bar (spent on parts). `earned` and `spent` are
 * ready-made text; the two pct are 0 to 100. labelWidth "56" is the solo Hisaab, "80" the shop's.
 */
export function MMonthBarRow({
  label,
  labelWidth = "56",
  earned,
  spent,
  earnedPct,
  spentPct,
  ...rest
}) {
  return (
    <div {...rest} style={MONTH}>
      <span style={String(labelWidth) === "80" ? MONTH_LABEL_80 : MONTH_LABEL_56}>{label}</span>
      <div style={MONTH_BARS}>
        <div style={MONTH_LINE}>
          <div style={MONTH_TRACK}>
            <div data-part="earned" style={{ width: width(earnedPct), ...MONTH_EARNED }} />
          </div>
          <span style={MONTH_VALUE}>{earned}</span>
        </div>
        <div style={MONTH_LINE}>
          <div style={MONTH_TRACK}>
            <div data-part="spent" style={{ width: width(spentPct), ...MONTH_SPENT }} />
          </div>
          <span style={MONTH_VALUE}>{spent}</span>
        </div>
      </div>
    </div>
  );
}

/** MLegend({ earned, spent }): the two swatches above the month bars, with the page's words. */
export function MLegend({ earned, spent }) {
  return (
    <div style={LEGEND}>
      <span style={LEGEND_ITEM}>
        <span style={SWATCH_EARNED} />
        {earned}
      </span>
      <span style={LEGEND_ITEM}>
        <span style={SWATCH_SPENT} />
        {spent}
      </span>
    </div>
  );
}
