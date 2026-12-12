import { Icon } from "../../Icon.jsx";
import { TONE } from "../../tokens.js";

export type StatusKind = "owed" | "open" | "paid" | "loss" | "nobill";

const LOOK: Record<StatusKind, { icon: string; bg: string; fg: string }> = {
  owed: { icon: "wallet", bg: TONE.warning.soft, fg: TONE.warning.text },
  open: { icon: "clock", bg: TONE.primary.soft, fg: TONE.primary.text },
  paid: { icon: "check", bg: TONE.success.soft, fg: TONE.success.text },
  loss: { icon: "minus", bg: TONE.danger.soft, fg: TONE.danger.text },
  nobill: { icon: "package", bg: "var(--paper, #f1f2f2)", fg: "var(--muted, #5f6666)" },
};

/** A rounded-square status chip. Radius follows the nested recipe (--r-card-inner), a little less on the 36 size. */
export function StatusIcon({
  kind,
  size = 44,
  label,
}: {
  kind: StatusKind;
  size?: 36 | 44 | 48;
  label: string;
}) {
  const look = LOOK[kind];
  return (
    <span
      role="img"
      aria-label={label}
      style={{
        width: size,
        height: size,
        borderRadius: size === 36 ? 10 : "var(--r-card-inner, 10px)",
        display: "grid",
        placeItems: "center",
        flex: "none",
        background: look.bg,
        color: look.fg,
      }}
    >
      <Icon name={look.icon} size={size === 36 ? 18 : 22} strokeWidth={2} style={undefined} />
    </span>
  );
}
