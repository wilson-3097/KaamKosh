// The pieces of the start pages that are not in the kit: the card heading, the labelled field and the error line.
import { cloneElement, useId } from "react";
import { Icon } from "@/components/ts/Icon.jsx";

const FIELD = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink)",
};
const FIELD_ROW = { display: "flex", justifyContent: "space-between" };
const GROUP = {
  display: "flex",
  height: "44px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
const GROUP_INVALID = { ...GROUP, border: "1px solid var(--danger-solid)" };
const PREFIX = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0 12px",
  borderRight: "1px solid var(--line)",
  color: "var(--ink-muted)",
  fontSize: "15px",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  padding: "0 12px",
  fontFamily: "inherit",
  fontSize: "15px",
  color: "var(--ink)",
  background: "transparent",
};
const HELP = { fontSize: "13px", fontWeight: "400", color: "var(--ink-muted)" };
const ERROR_LINE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
/** The card heading: the 24px title and, when given, its muted line under it. */
export function CardHeading({ title, subtitle }) {
  const heading = <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "600" }}>{title}</h1>;
  if (!subtitle) return heading;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {heading}
      <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>{subtitle}</span>
    </div>
  );
}

/**
 * Field({ label, link, prefix, help, invalid, children }): the labelled one-line field. `link` is
 * the trailing node of the label row ("Change"). `prefix` the addon ("+91"). `children` the one
 * <input> (give it `style={FIELD_INPUT}`); the Field gives it the id its <label> points at. The
 * label wraps only the label words: a button inside a <label> would take over the label.
 */
export function Field({ label, link, prefix, help, errorId, invalid = false, children }) {
  const id = useId();
  const helpId = useId();
  return (
    <div style={FIELD}>
      <span style={FIELD_ROW}>
        <label htmlFor={id}>{label}</label>
        {link ?? null}
      </span>
      <span className="kk-field" style={invalid ? GROUP_INVALID : GROUP}>
        {prefix ? <span style={PREFIX}>{prefix}</span> : null}
        {cloneElement(children, {
          id,
          "aria-describedby":
            [help ? helpId : null, errorId].filter(Boolean).join(" ") || undefined,
          "aria-invalid": invalid ? "true" : undefined,
        })}
      </span>
      {help ? (
        <span id={helpId} style={HELP}>
          {help}
        </span>
      ) : null}
    </div>
  );
}

/** The style of the <input> inside a Field. */
export const FIELD_INPUT = INPUT;

/** The red line under a field: a warning triangle and the words. */
export function ErrorLine({ id, children }) {
  if (!children) return null;
  return (
    <span id={id} role="alert" style={ERROR_LINE}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </span>
  );
}
