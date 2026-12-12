import type { CSSProperties } from "react";
/** A grey placeholder block. Static: no decorative loop. */
export function Skeleton({
  width = "100%",
  height = 16,
  radius = 8,
  style,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "block",
        width,
        height,
        borderRadius: radius,
        background: "var(--paper-3, var(--surface-sunken, #e8e9e9))",
        ...style,
      }}
    />
  );
}
