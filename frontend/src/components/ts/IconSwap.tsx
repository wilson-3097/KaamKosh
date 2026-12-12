import type { CSSProperties } from "react";
import { Icon } from "./Icon.jsx";

/** Two stacked icons that cross-fade with a small blur and scale (.kk-icon-swap). `active` shows `activeIcon`. */
export function IconSwap({
  icon,
  activeIcon,
  active,
  size = 24,
  strokeWidth = 2,
  style,
}: {
  icon: string;
  activeIcon: string;
  active: boolean;
  size?: number;
  strokeWidth?: number;
  style?: CSSProperties;
}) {
  return (
    <span className="kk-icon-swap" data-on={active ? "true" : "false"} style={style}>
      <span className="kk-icon-a" style={{ display: "grid" }}>
        <Icon name={icon} size={size} strokeWidth={strokeWidth} style={{}} />
      </span>
      <span className="kk-icon-b" style={{ display: "grid" }}>
        <Icon name={activeIcon} size={size} strokeWidth={strokeWidth} style={{}} />
      </span>
    </span>
  );
}
