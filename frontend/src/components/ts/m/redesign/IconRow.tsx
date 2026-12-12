import type { ReactNode } from "react";

/** A list row: icon, two text lines, a right-aligned value block. A button when `onClick`, a link when `href`, else a div. */
export function IconRow({
  icon,
  title,
  subtitle,
  value,
  valueSub,
  onClick,
  href,
  last = false,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  value?: string;
  valueSub?: string;
  onClick?: () => void;
  href?: string;
  /** The last row of a card: no divider under it. */
  last?: boolean;
}) {
  const style = {
    display: "grid",
    gridTemplateColumns: "auto 1fr auto",
    gap: 12,
    alignItems: "center",
    minHeight: 56,
    width: "100%",
    padding: "10px var(--pad-card)",
    borderBottom: last ? 0 : "1px solid var(--line-a)",
    background: "transparent",
    color: "inherit",
    textAlign: "left" as const,
    textDecoration: "none",
    font: "inherit",
    cursor: onClick || href ? "pointer" : undefined,
  };
  const body = (
    <>
      {icon}
      <span style={{ minWidth: 0 }}>
        <b
          style={{
            display: "block",
            fontSize: 15,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </b>
        {subtitle ? (
          <small style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>
            {subtitle}
          </small>
        ) : null}
      </span>
      <span style={{ textAlign: "right" }}>
        {value ? (
          <b style={{ display: "block", fontSize: 15, fontVariantNumeric: "tabular-nums" }}>
            {value}
          </b>
        ) : null}
        {valueSub ? (
          <small style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>
            {valueSub}
          </small>
        ) : null}
      </span>
    </>
  );
  if (href)
    return (
      <a href={href} onClick={onClick} style={style}>
        {body}
      </a>
    );
  if (onClick)
    return (
      <button
        type="button"
        onClick={onClick}
        style={{ ...style, border: 0, borderBottom: last ? 0 : "1px solid var(--line-a)" }}
      >
        {body}
      </button>
    );
  return <div style={style}>{body}</div>;
}
