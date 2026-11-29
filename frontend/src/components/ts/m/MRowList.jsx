// The bordered lists of the phone-width design: label and value rows (a saved reply, a job's
// fields) and visit rows (earlier work). Lifted from en-imran-saved, en-imran-history and
// en-raju-job141. The two paddings differ by 2px and are not merged.

// en-imran-saved: the field list. It has an inner column that the visit list does not have.
const LIST_4 = { border: "1px solid var(--line)", borderRadius: "12px", padding: "4px 16px" };
const LIST_4_INNER = { display: "flex", flexDirection: "column" };
// en-imran-history: the visit list (also My work rows).
const LIST_2 = { border: "1px solid var(--line)", borderRadius: "12px", padding: "2px 16px" };

const FIELD_ROW = { display: "flex", gap: "12px", padding: "10px 0", alignItems: "baseline" };
const FIELD_ROW_NEXT = {
  display: "flex",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  alignItems: "baseline",
};
const FIELD_LABEL = { flex: "none", width: "104px", fontSize: "16px", color: "var(--ink-muted)" };
const FIELD_VALUE = {
  flex: "1",
  minWidth: "0",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};

const VISIT_ROW = { display: "flex", alignItems: "center", gap: "12px", padding: "10px 0" };
const VISIT_ROW_NEXT = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
};
const VISIT_DATE = { flex: "none", width: "76px", fontSize: "16px", color: "var(--ink-muted)" };
const VISIT_WORK = { flex: "1", minWidth: "0", fontSize: "16px", fontWeight: "500" };
const VISIT_AMOUNT = {
  fontSize: "18px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
};

/**
 * MRowList({ pad: "4"|"2", style, children }): the bordered box around rows.
 * "4" holds MFieldRow rows, "2" holds MVisitRow rows (or a page's own rows).
 */
export function MRowList({ pad = "4", style, children, ...rest }) {
  if (String(pad) === "2") {
    return (
      <div {...rest} data-list="2" style={style ? { ...LIST_2, ...style } : LIST_2}>
        {children}
      </div>
    );
  }
  return (
    <div {...rest} data-list="4" style={style ? { ...LIST_4, ...style } : LIST_4}>
      <div style={LIST_4_INNER}>{children}</div>
    </div>
  );
}

/**
 * MFieldRow({ label, first, children }): a 104px grey label and its value. `children` is the
 * value: text, a badge, or the page's own content. Every row but the first has the top rule.
 */
export function MFieldRow({ label, first = false, children, ...rest }) {
  return (
    <div {...rest} style={first ? FIELD_ROW : FIELD_ROW_NEXT}>
      <span style={FIELD_LABEL}>{label}</span>
      <span style={FIELD_VALUE}>{children}</span>
    </div>
  );
}

/**
 * MVisitRow({ date, work, amount, first }): one earlier visit. All three are ready-made text
 * (the date from monthDay(), the amount from money()). Without an amount its cell is left out.
 */
export function MVisitRow({ date, work, amount, first = false, ...rest }) {
  return (
    <div {...rest} style={first ? VISIT_ROW : VISIT_ROW_NEXT}>
      <span style={VISIT_DATE}>{date}</span>
      <span style={VISIT_WORK}>{work}</span>
      {amount === null || amount === undefined || amount === "" ? null : (
        <span style={VISIT_AMOUNT}>{amount}</span>
      )}
    </div>
  );
}
