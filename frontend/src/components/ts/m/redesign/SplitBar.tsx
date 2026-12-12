import type { ReactNode } from "react";

/** Bold the first occurrence of `amount` inside a preformatted label ("Parts ₹1,000"). */
function emph(label: string, amount?: string, color = "var(--ink)"): ReactNode {
  const i = amount ? label.indexOf(amount) : -1;
  if (!amount || i < 0) return label;
  return (
    <>
      {label.slice(0, i)}
      <b style={{ color }}>{amount}</b>
      {label.slice(i + amount.length)}
    </>
  );
}

/**
 * Two-part bar (parts cost vs profit) with a legend. Renders nothing unless both are >= 0 and the total is positive.
 * Optional: `soft` draws the parts in a soft amber, `spread` pushes the legend ends apart, `amounts` bolds the figures,
 * `loss` shows the second legend item in the danger colour and fills the bar with the parts alone.
 */
export function SplitBar({
  parts,
  profit,
  labels,
  soft = false,
  spread = false,
  amounts,
  loss = false,
}: {
  parts: number;
  profit: number;
  labels: { parts: string; profit: string };
  soft?: boolean;
  spread?: boolean;
  amounts?: { parts: string; profit: string };
  loss?: boolean;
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
        {a > 0 ? (
          <i
            style={{
              display: "block",
              flex: loss ? 1 : a,
              borderRadius: soft ? 3 : undefined,
              background: soft ? "var(--warn-soft, #fff1dc)" : "var(--warn)",
              border: soft ? "1px solid oklch(0.6 0.12 70 / 0.3)" : undefined,
            }}
          />
        ) : null}
        {b > 0 && !loss ? (
          <i
            style={{
              display: "block",
              flex: b,
              borderRadius: soft ? 3 : undefined,
              background: soft ? "var(--neem-fill, #12a373)" : "var(--primary)",
            }}
          />
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: spread ? "space-between" : undefined,
          gap: "4px 16px",
          marginTop: 10,
          fontSize: 13,
          color: "var(--muted)",
        }}
      >
        <span>{emph(labels.parts, amounts?.parts)}</span>
        <span>
          {emph(
            labels.profit,
            amounts?.profit,
            loss ? "var(--danger-text, var(--danger))" : "var(--ok, #0a7a48)",
          )}
        </span>
      </div>
    </div>
  );
}
