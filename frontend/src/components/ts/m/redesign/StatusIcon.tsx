import { Icon } from "../../Icon.jsx";
import { TONE } from "../../tokens.js";
import { RupeeIcon } from "./RupeeIcon.tsx";

export type StatusKind = "owed" | "open" | "paid" | "loss" | "nobill";

const LOOK: Record<StatusKind, { icon: string; bg: string; fg: string }> = {
  owed: { icon: "coin", bg: TONE.warning.soft, fg: TONE.warning.text },
  open: { icon: "clock", bg: TONE.primary.soft, fg: TONE.primary.text },
  paid: { icon: "check", bg: TONE.success.soft, fg: TONE.success.text },
  loss: { icon: "minus", bg: TONE.danger.soft, fg: TONE.danger.text },
  nobill: { icon: "file-text", bg: TONE.primary.soft, fg: TONE.primary.text },
};

/** A rounded-square status chip. Radius follows the nested recipe (--r-card-inner), a little less on the 36 size. */
export function StatusIcon({
  kind,
  size = 44,
  label,
  round = false,
}: {
  kind: StatusKind;
  size?: 36 | 44 | 48;
  label: string;
  /** A circle (the timeline dot) instead of the rounded square. */
  round?: boolean;
}) {
  const look = LOOK[kind];
  return (
    <span
      role="img"
      aria-label={label}
      style={{
        width: size,
        height: size,
        borderRadius: round ? "50%" : size === 36 ? 10 : "var(--r-card-inner, 10px)",
        display: "grid",
        placeItems: "center",
        flex: "none",
        background: look.bg,
        color: look.fg,
      }}
    >
      {look.icon === "coin" ? (
        <RupeeIcon size={size === 36 && !round ? 18 : 20} />
      ) : (
        <Icon
          name={look.icon}
          size={size === 36 && !round ? 18 : 20}
          strokeWidth={2}
          style={undefined}
        />
      )}
    </span>
  );
}
