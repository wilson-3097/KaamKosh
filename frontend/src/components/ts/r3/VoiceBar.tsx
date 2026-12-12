import type { PointerEvent } from "react";
import { Icon } from "../Icon.jsx";

export interface VoiceBarProps {
  /** Pill text, e.g. "Hold and say". */
  label: string;
  keyboardLabel: string;
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onKeyboard: () => void;
  disabled?: boolean;
}

const BARS = [0.45, 0.95, 0.65, 0.35];

/** Shared mobile voice control: 56px hold pill + 56px keyboard square. Space/Enter hold too. */
export function VoiceBar({
  label,
  keyboardLabel,
  onHoldStart,
  onHoldEnd,
  onKeyboard,
  disabled = false,
}: VoiceBarProps) {
  const end = (e: PointerEvent) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    onHoldEnd();
  };
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onHoldStart();
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            onHoldStart();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") onHoldEnd();
        }}
        style={{
          flex: 1,
          height: 56,
          border: 0,
          borderRadius: "var(--r-pill, 999px)",
          background: "var(--field, #1DC98C)",
          color: "var(--field-ink, #06341F)",
          fontWeight: 600,
          fontSize: "var(--t17, 17px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          cursor: "pointer",
          boxShadow: "var(--sh-2, none)",
          touchAction: "none",
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            height: 20,
          }}
        >
          {BARS.map((h) => (
            <i
              key={h}
              style={{
                width: 3,
                height: 20,
                borderRadius: 2,
                background: "currentColor",
                transform: `scaleY(${h})`,
              }}
            />
          ))}
        </span>
        {label}
      </button>
      <button
        type="button"
        aria-label={keyboardLabel}
        onClick={onKeyboard}
        style={{
          width: 56,
          height: 56,
          flex: "none",
          borderRadius: 14,
          border: "1px solid var(--rule, var(--line))",
          background: "var(--card, #fff)",
          color: "var(--ink)",
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
        }}
      >
        <Icon name="keyboard" size={24} strokeWidth={1.8} style={{}} />
      </button>
    </div>
  );
}
