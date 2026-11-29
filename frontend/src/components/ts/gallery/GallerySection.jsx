import { FONT } from "../tokens.js";

const SECTION = { display: "flex", flexDirection: "column", gap: "16px", padding: "24px 0" };
const HEAD = { display: "flex", flexDirection: "column", gap: "4px" };
const TITLE = { margin: "0", font: "var(--text-title-md)", color: "var(--ink)" };
const LIFT = { margin: "0", font: "var(--text-body-sm)", color: "var(--ink-muted)" };
const BODY = { display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "16px" };

/** One block of the kit gallery: a title, the artboards the parts are lifted from, and the parts. */
export function GallerySection({ id, title, lift, children }) {
  return (
    <section id={id} aria-label={title} style={{ ...SECTION, fontFamily: FONT }}>
      <div style={HEAD}>
        <h2 style={TITLE}>{title}</h2>
        {lift ? <p style={LIFT}>Lift from: {lift}</p> : null}
      </div>
      <div style={BODY}>{children}</div>
    </section>
  );
}

const CELL = { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "6px" };
const CAPTION = { font: "var(--text-body-sm)", color: "var(--ink-muted)" };

/** A part with a caption naming its variant. */
export function GalleryCell({ caption, children }) {
  return (
    <div style={CELL}>
      {children}
      <span style={CAPTION}>{caption}</span>
    </div>
  );
}
