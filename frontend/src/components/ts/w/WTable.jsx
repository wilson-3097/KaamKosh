// The web data table. Lifted from en-web-imran-jobs (frame, 720px table, left and right headers,
// day group row, highlighted "just saved" row) and en-web-raju-jobs (900px table).
// content-box on purpose: a cell of height 36px with padding 6px 16px is a 48px row.
const FRAME = {
  overflowX: "auto",
  border: "1px solid var(--line-a)",
  borderRadius: "12px",
  background: "var(--surface)",
};
function tableStyle(minWidth) {
  return { width: "100%", minWidth, borderCollapse: "collapse", fontFamily: "inherit" };
}
// The drawn minimum widths: 300 (earlier visits), 420 (Hisaab and Ask bar tables, passport work
// by type), 480 (passport recent work), 560 (customer jobs), 640 (my work), 720 (solo jobs),
// 760 (awaiting OK), 900 (team jobs and late jobs).
const TABLE_BY = {
  300: tableStyle("300px"),
  420: tableStyle("420px"),
  480: tableStyle("480px"),
  560: tableStyle("560px"),
  640: tableStyle("640px"),
  680: tableStyle("680px"),
  720: tableStyle("720px"),
  760: tableStyle("760px"),
  900: tableStyle("900px"),
};
const THEAD = { background: "var(--surface-subtle)" };
const TH = {
  height: "36px",
  padding: "0 16px",
  textAlign: "left",
  fontSize: "13px",
  fontWeight: "500",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  borderBottom: "1px solid var(--line-a)",
};
const TH_RIGHT = { ...TH, textAlign: "right" };
const TD = {
  height: "36px",
  padding: "6px 16px",
  textAlign: "left",
  fontSize: "14px",
  color: "var(--ink)",
  verticalAlign: "middle",
  borderBottom: "1px solid var(--line-a)",
};
const TD_RIGHT = { ...TD, textAlign: "right" };
const TD_HIGHLIGHT = { ...TD, background: "var(--primary-soft)" };
const TD_RIGHT_HIGHLIGHT = { ...TD_RIGHT, background: "var(--primary-soft)" };
const GROUP = {
  padding: "10px 16px",
  background: "var(--surface-subtle)",
  fontSize: "13px",
  fontWeight: "600",
  color: "var(--ink-muted)",
  borderBottom: "1px solid var(--line-a)",
};

/** WTableFrame({ children, ...rest }): the rounded frame that scrolls the table sideways. */
export function WTableFrame({ children, ...rest }) {
  return (
    <div {...rest} style={FRAME}>
      {children}
    </div>
  );
}

/**
 * WTable({ minWidth, label, children })
 * minWidth: 300 | 420 | 480 | 560 | 640 | 680 | 720 | 760 | 900 (px, as drawn). `label` names the table
 * for screen readers (aria-label) when given.
 */
export function WTable({ minWidth, label, children }) {
  let look = TABLE_BY[minWidth];
  if (!look) {
    if (import.meta.env.DEV) console.error(`WTable: min-width ${minWidth} is not drawn`);
    look = TABLE_BY[720];
  }
  return (
    <table aria-label={label} style={look}>
      {children}
    </table>
  );
}

/** WTHead({ children }): the grey <thead> with its one <tr>; children are WTh cells. */
export function WTHead({ children }) {
  return (
    <thead style={THEAD}>
      <tr>{children}</tr>
    </thead>
  );
}

/** WTh({ align = "left", children }): a column header (scope="col"); "right" for money. */
export function WTh({ align = "left", children }) {
  return (
    <th scope="col" style={align === "right" ? TH_RIGHT : TH}>
      {children}
    </th>
  );
}

/**
 * WTd({ align = "left", highlight = false, colSpan, children })
 * A body cell, 48px tall. `highlight` tints it var(--primary-soft) (every cell of the just-saved
 * or selected row gets it).
 */
export function WTd({ align = "left", highlight = false, colSpan, children }) {
  const look =
    align === "right" ? (highlight ? TD_RIGHT_HIGHLIGHT : TD_RIGHT) : highlight ? TD_HIGHLIGHT : TD;
  return (
    <td colSpan={colSpan} style={look}>
      {children}
    </td>
  );
}

/** WGroupRow({ colSpan, children }): a full-width grey day row ("Today · Sat, Nov 28"). */
export function WGroupRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} style={GROUP}>
        {children}
      </td>
    </tr>
  );
}
