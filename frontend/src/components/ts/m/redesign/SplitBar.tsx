/** Two-part bar (parts cost vs profit) with a legend. Renders nothing unless both are >= 0 and the total is positive. */
export function SplitBar({
  parts,
  profit,
  labels,
}: {
  parts: number;
  profit: number;
  labels: { parts: string; profit: string };
}) {
  const a = Math.max(0, parts);
  const b = Math.max(0, profit);
  if (!(a + b > 0)) return null;
  return (
    <div>
      <div
        aria-hidden="true"
        style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", gap: 3 }}
      >
        {a > 0 ? <i style={{ display: "block", flex: a, background: "var(--warn)" }} /> : null}
        {b > 0 ? <i style={{ display: "block", flex: b, background: "var(--primary)" }} /> : null}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "4px 16px",
          marginTop: 10,
          fontSize: 13,
          color: "var(--muted)",
        }}
      >
        <span>{labels.parts}</span>
        <span>{labels.profit}</span>
      </div>
    </div>
  );
}
