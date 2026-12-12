import type { ReactNode } from "react";

const TONES = {
  primary: ["var(--neem-soft, #e4f6ee)", "var(--neem-text, #0b7a57)"],
  warning: ["var(--warn-soft, #fff1dc)", "var(--warn, #9a5b00)"],
  muted: ["var(--paper, #f1f2f2)", "var(--muted, #5f6666)"],
} as const;

/** A tinted rounded-square icon chip (36 by default) for list rows. Radius follows the nested recipe. */
export function Chip({
  tone,
  size = 36,
  children,
}: {
  tone: keyof typeof TONES;
  size?: number;
  children: ReactNode;
}) {
  const [bg, fg] = TONES[tone];
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: "var(--r-card-inner, 10px)",
        display: "grid",
        placeItems: "center",
        flex: "none",
        background: bg,
        color: fg,
      }}
    >
      {children}
    </span>
  );
}
