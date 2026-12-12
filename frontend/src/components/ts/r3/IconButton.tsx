import type { ButtonHTMLAttributes } from "react";
import { Tip } from "../HelpTip.jsx";
import { Icon } from "../Icon.jsx";

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  icon: string;
  /** Names the button and is the tooltip text. */
  "aria-label": string;
  sm?: boolean;
  pri?: boolean;
}

/** 40px (sm 32px) icon button. A 44px hit area is kept on the phone through the inset span. */
export function IconButton({ icon, sm = false, pri = false, style, ...rest }: IconButtonProps) {
  const size = sm ? 32 : 40;
  return (
    <Tip action text={rest["aria-label"]}>
      <button
        type="button"
        {...rest}
        style={{
          position: "relative",
          display: "inline-grid",
          placeItems: "center",
          width: size,
          height: size,
          padding: 0,
          borderRadius: sm ? 10 : 12,
          background: pri ? "var(--neem, #007A55)" : "var(--card, #fff)",
          border: `1px solid ${pri ? "var(--neem, #007A55)" : "var(--rule, var(--line))"}`,
          color: pri ? "var(--neem-ink, #fff)" : "var(--ink)",
          cursor: rest.disabled ? "not-allowed" : "pointer",
          opacity: rest.disabled ? 0.5 : 1,
          ...style,
        }}
      >
        <span aria-hidden="true" style={{ position: "absolute", inset: sm ? -6 : -2 }} />
        <Icon name={icon} size={sm ? 16 : 20} strokeWidth={1.8} style={{}} />
      </button>
    </Tip>
  );
}
