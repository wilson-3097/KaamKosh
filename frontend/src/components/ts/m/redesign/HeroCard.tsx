import type { ReactNode } from "react";

/** The dark hero card: emerald glow top right, a white-alpha top edge. `muted` dims the big number (no bill yet). */
export function HeroCard({
  title,
  subtitle,
  leading,
  trailing,
  big,
  bigLabel,
  muted = false,
  children,
  actions,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  big?: string;
  bigLabel?: string;
  muted?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section
      style={{
        position: "relative",
        overflow: "hidden",
        background: "var(--shell)",
        color: "var(--on-shell, #fff)",
        borderRadius: 28,
        padding: 18,
        border: "1px solid var(--line-a-dark)",
        boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.08)",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(90% 70% at 100% 0%, oklch(0.42 0.1 165 / 0.45), transparent 65%)",
        }}
      />
      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {leading}
          <div style={{ minWidth: 0 }}>
            <b
              style={{
                display: "block",
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: "-0.01em",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {title}
            </b>
            {subtitle ? (
              <small style={{ color: "var(--on-shell-muted)", fontSize: 13 }}>{subtitle}</small>
            ) : null}
          </div>
          {trailing ? <div style={{ marginLeft: "auto", flex: "none" }}>{trailing}</div> : null}
        </div>
        {big ? (
          <>
            <div
              style={{
                margin: "18px 0 2px",
                fontSize: muted ? 30 : 38,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1,
                fontVariantNumeric: "tabular-nums",
                color: muted ? "var(--on-shell-muted)" : undefined,
              }}
            >
              {big}
            </div>
            {bigLabel ? (
              <div style={{ color: "var(--on-shell-muted)", fontSize: 13 }}>{bigLabel}</div>
            ) : null}
          </>
        ) : null}
        {children}
        {actions ? <div style={{ display: "flex", gap: 8, marginTop: 16 }}>{actions}</div> : null}
      </div>
    </section>
  );
}
