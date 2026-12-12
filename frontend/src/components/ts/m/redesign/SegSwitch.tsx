import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { Icon } from "../../Icon.jsx";

export type SegOption = { id: string; label: string; icon?: string | ReactNode };

/** Two-option segmented control. The pill slides with transform only. Arrow keys move and select (radiogroup). */
export function SegSwitch({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: [SegOption, SegOption];
  onChange: (id: string) => void;
  label?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (at + step + options.length) % options.length;
    onChange(options[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      style={{
        position: "relative",
        display: "inline-grid",
        gridTemplateColumns: "1fr 1fr",
        height: 44,
        padding: 4,
        borderRadius: 22,
        background: "oklch(0.25 0.01 180 / 0.08)",
      }}
    >
      <span
        aria-hidden="true"
        data-testid="seg-pill"
        style={{
          position: "absolute",
          top: 4,
          bottom: 4,
          left: 4,
          width: "calc(50% - 4px)",
          borderRadius: 18,
          background: "var(--card)",
          boxShadow: "0 1px 3px oklch(0.2 0.02 180 / 0.15)",
          transform: `translateX(${at * 100}%)`,
          transition: "transform 0.3s var(--ease)",
        }}
      />
      {options.map((o, i) => {
        const on = i === at;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a sliding-pill segmented control, not a native radio
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            style={{
              position: "relative",
              zIndex: 1,
              margin: "-4px 0", // the tap target is the full 44px
              height: 44,
              padding: "0 14px",
              display: "flex",
              gap: 6,
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              fontWeight: on ? 700 : 600,
              color: on ? "var(--ink)" : "var(--muted)",
              cursor: "pointer",
              transition: "color 0.2s",
            }}
          >
            {typeof o.icon === "string" ? (
              <Icon name={o.icon} size={16} strokeWidth={on ? 2.25 : 2} style={undefined} />
            ) : (
              o.icon
            )}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
