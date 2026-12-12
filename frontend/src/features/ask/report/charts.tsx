// Small inline-SVG/CSS charts of the Ask report. Reveal is the app's mask wipe (.kk-wipe, off for reduced
// motion). Colours are the app's tokens: --neem-fill for fills, --primary for text on white.
import type { CSSProperties, ReactNode } from "react";

export const GREEN = "var(--neem-fill, #12a373)";
const FAINT = 0.38;
export const SLICES = ["#0f875f", "#e08a1e", "#3a86b8", "#7cc4a7", "#d9573f", "#b8c4c0"];

/** Vertical bars: one per bucket (a second series sits beside it), the best one full strength. */
export function Bars({
  points,
  second,
  height = 120,
  best,
  label,
  text,
  aria,
}: {
  points: { at: string; value: number }[];
  second?: number[];
  height?: number;
  best?: string;
  label: (at: string) => string;
  text: (value: number) => string;
  aria: string;
}) {
  const top = Math.max(1, ...points.map((p) => Math.abs(p.value)), ...(second ?? []).map(Math.abs));
  const dense = points.length > 6;
  const marks = new Set([0, points.length - 1, Math.floor((points.length - 1) / 2)]);
  return (
    <div role="img" aria-label={aria} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div
        className="kk-wipe"
        style={{
          height,
          display: "flex",
          alignItems: "flex-end",
          gap: dense ? 2 : 6,
          borderBottom: "1px solid var(--line-a)",
        }}
      >
        {points.map((p, i) => {
          const on = best === undefined || best === p.at;
          const h = Math.max(2, (Math.abs(p.value) / top) * (height - 18));
          const h2 = second ? Math.max(2, (Math.abs(second[i] ?? 0) / top) * (height - 18)) : 0;
          return (
            <div
              key={p.at}
              title={`${label(p.at)} · ${text(p.value)}`}
              style={{
                flex: 1,
                minWidth: 0,
                height: "100%",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: 2,
                position: "relative",
              }}
            >
              {best === p.at && !second ? (
                <span
                  style={{
                    position: "absolute",
                    bottom: h + 3,
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    color: "var(--primary-text)",
                  }}
                >
                  {text(p.value)}
                </span>
              ) : null}
              <span
                style={{
                  width: "100%",
                  maxWidth: 36,
                  height: h,
                  borderRadius: "4px 4px 1px 1px",
                  background: p.value < 0 ? "var(--danger-text)" : GREEN,
                  opacity: on ? 1 : FAINT,
                }}
              />
              {second ? (
                <span
                  style={{
                    width: "100%",
                    maxWidth: 36,
                    height: h2,
                    borderRadius: "4px 4px 1px 1px",
                    background: "var(--data-orange, #f97316)",
                    opacity: 0.85,
                  }}
                />
              ) : null}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: dense ? 2 : 6, fontSize: 11, color: "var(--ink-muted)" }}>
        {points.map((p, i) => (
          <span
            key={p.at}
            style={{
              flex: 1,
              minWidth: 0,
              textAlign: "center",
              whiteSpace: "nowrap",
              overflow: "visible",
              visibility: !dense || marks.has(i) ? "visible" : "hidden",
            }}
          >
            {!dense || marks.has(i) ? label(p.at) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A ring with a percent in the middle (profit margin). */
export function Ring({
  pct,
  size = 72,
  color = GREEN,
  aria,
}: {
  pct: number;
  size?: number;
  color?: string;
  aria: string;
}) {
  const r = 15.9155; // circumference 100
  const v = Math.max(0, Math.min(100, pct));
  return (
    <span
      role="img"
      aria-label={aria}
      className="kk-wipe"
      style={{ position: "relative", width: size, height: size, flex: "none", display: "grid" }}
    >
      <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--line-a)" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${v} ${100 - v}`}
          transform="rotate(-90 18 18)"
        />
      </svg>
      <b
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          fontSize: size > 64 ? 17 : 14,
          fontVariantNumeric: "tabular-nums",
          color: pct < 0 ? "var(--danger-text)" : undefined,
        }}
      >
        {Math.round(pct)}%
      </b>
    </span>
  );
}

/** A donut of shares; `center` is drawn in the hole. */
export function Donut({
  slices,
  size = 112,
  center,
  aria,
}: {
  slices: { value: number; color: string }[];
  size?: number;
  center?: ReactNode;
  aria: string;
}) {
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const r = 15.9155;
  let at = 0;
  return (
    <span
      role="img"
      aria-label={aria}
      className="kk-wipe"
      style={{ position: "relative", width: size, height: size, flex: "none", display: "grid" }}
    >
      <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--line-a)" strokeWidth="5" />
        {slices.map((s) => {
          const len = (s.value / total) * 100;
          const start = at;
          at += len;
          return (
            <circle
              key={`${s.color}-${start}`}
              cx="18"
              cy="18"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="5"
              strokeDasharray={`${Math.max(0, len - 0.8)} ${100 - Math.max(0, len - 0.8)}`}
              strokeDashoffset={-start}
              transform="rotate(-90 18 18)"
            />
          );
        })}
      </svg>
      <span
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          fontWeight: 600,
          fontSize: 17,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {center}
      </span>
    </span>
  );
}

/** One long bar cut into coloured parts (billed = parts + profit). */
export function SplitBar({ parts }: { parts: { value: number; color: string; label: string }[] }) {
  const total = parts.reduce((n, p) => n + Math.max(0, p.value), 0) || 1;
  return (
    <div className="kk-wipe" style={{ display: "flex", gap: 3, height: 14 }}>
      {parts.map((p) => (
        <span
          key={p.label}
          title={p.label}
          style={{
            flex: `${Math.max(0, p.value) / total} 1 0`,
            minWidth: p.value > 0 ? 6 : 0,
            borderRadius: 4,
            background: p.color,
          }}
        />
      ))}
    </div>
  );
}

/** A horizontal rank bar: `pct` of the row's width, drawn in with the wipe. */
export function RankBar({
  pct,
  color = GREEN,
  height = 8,
}: {
  pct: number;
  color?: string;
  height?: number;
}) {
  return (
    <span
      style={{
        display: "block",
        height,
        borderRadius: 999,
        background: "var(--surface-subtle)",
        overflow: "hidden",
      }}
    >
      <span
        className="kk-wipe"
        style={{
          display: "block",
          width: `${Math.max(2, Math.min(100, pct))}%`,
          height: "100%",
          borderRadius: 999,
          background: color,
        }}
      />
    </span>
  );
}

/** A pill with an arrow: up is good unless `invert` (spending up is a warning). */
export function Delta({
  pct,
  invert = false,
  suffix,
}: {
  pct: number;
  invert?: boolean;
  suffix?: string;
}) {
  const up = pct >= 0;
  const good = invert ? !up : up;
  const tone = good
    ? { bg: "var(--trend-up-soft)", fg: "var(--trend-up)" }
    : { bg: "var(--warning-soft)", fg: "var(--warning-text)" };
  const pill: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "3px 9px 3px 7px",
    borderRadius: 999,
    background: tone.bg,
    color: tone.fg,
    fontSize: 13,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span style={pill}>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d={up ? "M6 10V2M2.5 5.5 6 2l3.5 3.5" : "M6 2v8M2.5 6.5 6 10l3.5-3.5"}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {Math.abs(pct) > 999 ? ">999" : Math.abs(Math.round(pct))}%
      </span>
      {suffix ? <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>{suffix}</span> : null}
    </span>
  );
}
