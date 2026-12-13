/** Paid-of-bill bar for the dark hero. Renders nothing when there is no bill. Labels are formatted by the caller. */
export function PayBar({
  paid,
  bill,
  labels,
}: {
  paid: number;
  bill: number;
  labels: { paid: string; bill: string };
}) {
  if (!(bill > 0)) return null;
  const share = Math.min(1, Math.max(0, paid / bill));
  return (
    <div style={{ marginTop: 16 }}>
      <div
        aria-hidden="true"
        style={{
          height: 10,
          borderRadius: 5,
          background: "rgb(255 255 255 / 0.1)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <i
          data-testid="pay-fill"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 5,
            background: "var(--primary-dark-text, #1dc98c)",
            transformOrigin: "left center",
            transform: `scaleX(${share})`,
            transition: "transform 0.3s var(--ease)",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 12,
          fontVariantNumeric: "tabular-nums",
          color: "var(--on-shell-muted)",
          marginTop: 6,
        }}
      >
        <span>{labels.paid}</span>
        <span>{labels.bill}</span>
      </div>
    </div>
  );
}
