/** A thin 6px progress meter for light surfaces (customer summary, job sheet). `pct` 0..100. */
export function Meter({ pct, label }: { pct: number; label?: string }) {
  const share = Math.min(100, Math.max(0, pct)) / 100;
  return (
    <div
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{
        height: 6,
        borderRadius: 3,
        background: "oklch(0.25 0.01 180 / 0.09)",
        overflow: "hidden",
      }}
    >
      <i
        data-testid="meter-fill"
        style={{
          display: "block",
          height: "100%",
          borderRadius: 3,
          background: "var(--neem-fill, #12a373)",
          transformOrigin: "left center",
          transform: `scaleX(${share})`,
          transition: "transform 0.4s var(--ease)",
        }}
      />
    </div>
  );
}
