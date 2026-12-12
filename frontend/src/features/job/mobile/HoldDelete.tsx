// The Delete job row of the phone job page: hold it while a red fill grows, and the job goes on to delete (onDone). Letting go
// cancels, so a stray tap does nothing. Keyboard: hold Enter or Space. Button twin: the "Delete now" link under it.
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";
import { buzz } from "@/lib/haptic.ts";

export const HOLD_MS = 900;

const ROW: CSSProperties = {
  minHeight: 48,
  width: "100%",
  marginTop: 16,
  borderRadius: 24,
  border: "1px solid oklch(0.55 0.18 25 / 0.25)",
  background: "transparent",
  color: "var(--danger)",
  font: "inherit",
  fontWeight: 700,
  fontSize: 14,
  cursor: "pointer",
  WebkitTouchCallout: "none",
};
const LABEL: CSSProperties = { gap: 8, justifyContent: "center", width: "100%" };
const TWIN: CSSProperties = {
  minHeight: 48,
  alignSelf: "center",
  padding: "0 16px",
  background: "none",
  border: 0,
  color: "var(--muted)",
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  textDecoration: "underline",
  cursor: "pointer",
};

export function HoldDelete({ onDone }: { onDone: () => void }) {
  const t = useT() as (key: string) => string;
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const start = () => {
    if (timer.current) return;
    setHolding(true);
    buzz(10);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      buzz([20, 30, 60]);
      onDone();
    }, HOLD_MS);
  };

  return (
    <>
      <button
        type="button"
        className="kk-hold"
        aria-label={t("mi.del.hold")}
        style={ROW}
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // a pointer that is already gone
          }
          start();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          if (!e.repeat) start();
        }}
        onKeyUp={stop}
        onBlur={stop}
      >
        <i
          className="kk-hold-fill"
          data-back={holding ? undefined : ""}
          style={{
            transform: holding ? "scaleX(1)" : undefined,
            transition: holding ? `transform ${HOLD_MS}ms linear` : undefined,
          }}
        />
        <span
          className="kk-hold-t"
          style={{ ...LABEL, opacity: holding ? 0 : 1, transitionDelay: holding ? "600ms" : "0ms" }}
        >
          <Icon name="x-circle" size={20} strokeWidth={2} style={undefined} />
          {t("mi.del.hold")}
        </span>
        <span
          className="kk-hold-t"
          aria-hidden="true"
          style={{
            ...LABEL,
            position: "absolute",
            inset: 0,
            justifyContent: "center",
            color: "#fff",
            opacity: holding ? 1 : 0,
            transitionDelay: holding ? "600ms" : "0ms",
          }}
        >
          <Icon name="x-circle" size={20} strokeWidth={2} style={undefined} />
          {t("mi.del.hold")}
        </span>
      </button>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span role="status" style={{ fontSize: 12, color: "var(--muted)", minHeight: 16 }}>
          {holding ? t("mi.del.holding") : ""}
        </span>
        <button type="button" style={TWIN} onClick={onDone}>
          {t("mi.del.now")}
        </button>
      </div>
    </>
  );
}
