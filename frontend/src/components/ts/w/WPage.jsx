// The web page frame inside the white sheet: the page head and the two wrapping columns.
// Lifted from en-web-imran-jobs (plain head with actions), en-web-imran-customer (back link over
// the title) and en-web-raju-job141 (back link, muted number, badges beside the title, actions).
import { WBackLink } from "./WBackLink.jsx";

// Wraps: the title block takes the row, the actions drop under it when there is no room.
const HEAD = { display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "12px 24px" };
const TITLE_BLOCK = {
  flex: "1",
  minWidth: "240px",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
// With a back link: the link and the title stack 6px apart inside the title block.
const BACK_STACK = { display: "flex", flexDirection: "column", gap: "6px" };
// With badges: the title and its badges share one wrapping row.
const TITLE_ROW = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" };
const H1 = { margin: "0", fontSize: "24px", lineHeight: "32px", fontWeight: "600" };
const NUMBER = { color: "var(--ink-muted)" };
const SUBTITLE = { fontSize: "14px", color: "var(--ink-muted)" };
const ACTIONS = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };

// Two columns that wrap below about 1000px of window: the main column takes almost all extra width.
const COLUMNS = { display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "flex-start" };
const MAIN = {
  flex: "999 1 560px",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
const SIDE = {
  flex: "1 1 352px",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  // The voice panel stays in view while the page scrolls.
  position: "sticky",
  top: "16px",
  maxHeight: "calc(100vh - 32px)",
  overflowY: "auto",
};

/**
 * WPageHead({ title, number, subtitle, back, badges, actions, titleId })
 * title: the h1 text. number: drawn muted before the title, then one space (job page "141").
 * subtitle: the 14px muted line under the title. back: { to, state, label } draws WBackLink above
 * the title. badges: nodes drawn beside the title in a wrapping row. actions: nodes in the actions
 * row (the row is always drawn, empty when there are none, as on every artboard).
 */
export function WPageHead({ title, number, subtitle, back, badges, actions, titleId }) {
  const h1 = (
    <h1 id={titleId} style={H1}>
      {number !== undefined && number !== null ? (
        <>
          <span style={NUMBER}>{number}</span>
          {` ${title}`}
        </>
      ) : (
        title
      )}
    </h1>
  );
  const titled = badges ? (
    <div style={TITLE_ROW}>
      {h1}
      {badges}
    </div>
  ) : (
    h1
  );
  return (
    <div style={HEAD}>
      <div style={TITLE_BLOCK}>
        {back ? (
          <div style={BACK_STACK}>
            <WBackLink to={back.to} state={back.state}>
              {back.label}
            </WBackLink>
            {titled}
          </div>
        ) : (
          titled
        )}
        {subtitle !== undefined && subtitle !== null ? (
          <span style={SUBTITLE}>{subtitle}</span>
        ) : null}
      </div>
      <div style={ACTIONS}>{actions}</div>
    </div>
  );
}

/** WColumns({ children }): the wrapping two-column row (WMain then WSide). */
export function WColumns({ children }) {
  return <div style={COLUMNS}>{children}</div>;
}

/** WMain({ children }): the wide column. */
export function WMain({ children }) {
  return <div style={MAIN}>{children}</div>;
}

/** WSide({ label, children }): the side column, an <aside> (named by `label` when given). */
export function WSide({ label, children }) {
  return (
    <aside aria-label={label} style={SIDE}>
      {children}
    </aside>
  );
}
