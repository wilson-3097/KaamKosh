import type { ReactNode } from "react";

/**
 * The redesign's page ground: paper colour, full-bleed inside a shell body that has `bleed` px of padding.
 * `head` stays put (back link, header); the children scroll under it with 18px side padding.
 */
export function Paper({
  bleed = 16,
  head,
  pad = "0 18px 24px",
  children,
}: {
  bleed?: number;
  head?: ReactNode;
  pad?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-part="paper"
      style={{
        margin: -bleed,
        background: "var(--paper, #f1f2f2)",
        flex: "1 1 0",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {head}
      <div
        className="kk-scroll"
        data-part="paper-scroll"
        style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: pad }}
      >
        {children}
      </div>
    </div>
  );
}
