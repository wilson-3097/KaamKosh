// The greeting block above the day's figures: the greeting as the page title and, under it, the date and
// the server's morning line. `actions` sit at the right (icon buttons).
const HEAD = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: "16px",
};
const TITLE = {
  margin: "0",
  fontFamily: "var(--font-display)",
  fontWeight: "800",
  fontSize: "var(--t34)",
  letterSpacing: "-0.045em",
  lineHeight: "1",
};
const SUB = { margin: "8px 0 0", fontSize: "var(--t15)", color: "var(--muted)" };
const ACTIONS = { display: "flex", gap: "8px", flex: "none" };

/** TodayStrip({ title, line, actions }): `title` is the greeting, `line` the date and the brief in the screen language. */
export default function TodayStrip({ title, line, actions }) {
  return (
    <div style={HEAD}>
      <div style={{ minWidth: "0" }}>
        <h1 style={TITLE}>{title}</h1>
        <p data-part="brief" style={SUB}>
          {line}
        </p>
      </div>
      <div style={ACTIONS}>{actions}</div>
    </div>
  );
}
