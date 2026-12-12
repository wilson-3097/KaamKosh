// The phone-width button. Lifted from en-reply-saved (primary and secondary 56 side by side),
// en-mic-permission (56 stacked), en-imran-pending (secondary 48), en-replies (primary 48) and
// en-meena-job137 (ghost 48, and the left-aligned reasons).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-mic-permission "Allow mic".
const PRIMARY_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "56px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  color: "#ffffff",
  border: "1px solid var(--primary)",
  boxShadow: "var(--shadow-primary)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};
// en-mic-permission "Type instead".
const SECONDARY_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "56px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};
// en-replies "OK" and en-imran-pending "Mark received": the 56 strings with height 48px.
const PRIMARY_48 = { ...PRIMARY_56, height: "48px" };
const SECONDARY_48 = { ...SECONDARY_56, height: "48px" };
// The voice note above the phone's mic row (not on an artboard): the 56 strings at 40px, with less padding.
const SMALL_40 = { height: "40px", padding: "0 12px", fontSize: "15px" };
const PRIMARY_40 = { ...PRIMARY_56, ...SMALL_40 };
const SECONDARY_40 = { ...SECONDARY_56, ...SMALL_40 };
// en-meena-job137 "Cancel": transparent, a transparent border, no shadow. Drawn at 48 only.
const GHOST_48 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "48px",
  padding: "0 18px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid transparent",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const BY = {
  primary: { 56: PRIMARY_56, 48: PRIMARY_48, 40: PRIMARY_40 },
  secondary: { 56: SECONDARY_56, 48: SECONDARY_48, 40: SECONDARY_40 },
  ghost: { 56: GHOST_48, 48: GHOST_48 },
};
// en-reply-saved: the two buttons of an action row share the width.
const FLEX = { flex: "1 1 0" };
// en-meena-job137 reasons: the same string with this one declaration appended.
const START = { justifyContent: "flex-start" };

/**
 * MButton({ variant: "primary"|"secondary"|"ghost", size: "56"|"48"|"40", flex, align: "center"|"start",
 * icon, to, state, as, busy, disabled, type, style, className, children, ...rest }).
 * A <button type="button"> by default; with `to` a router Link; with `as` that element (as="a" href).
 * `ghost` is always 48 high. `icon` is an icon name, drawn 20px before the label.
 * `busy` and `disabled` both stop the tap; `busy` also says aria-busy.
 */
export function MButton({
  variant = "primary",
  size = "56",
  flex = false,
  align = "center",
  icon,
  to,
  state,
  as,
  busy = false,
  disabled = false,
  type = "button",
  style,
  className,
  onClick,
  children,
  ...rest
}) {
  const look = (BY[variant] ?? BY.primary)[size] ?? (BY[variant] ?? BY.primary)[56];
  const off = disabled || busy;
  const merged = {
    ...(flex ? FLEX : null),
    ...look,
    ...(align === "start" ? START : null),
    ...style,
  };
  // A drawn <button> keeps the browser's centred text; .kk-btn-reset says text-align: inherit, so it is set here.
  const hover = variant === "primary" ? "kk-hover-primary" : "kk-hover-surface";
  const stateClass = off ? "kk-disabled" : hover;
  const marks = { "data-variant": variant, "data-size": variant === "ghost" ? "48" : String(size) };
  const inside = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={20}
          stroke={variant === "primary" ? "#ffffff" : "var(--ink)"}
          strokeWidth={2}
        />
      ) : null}
      {children}
    </>
  );

  if (to !== undefined || as) {
    const Tag = to !== undefined ? Link : as;
    const target = to !== undefined ? { to, state } : null;
    return (
      <Tag
        {...rest}
        {...target}
        {...marks}
        className={stateClass}
        style={merged}
        aria-disabled={off ? "true" : undefined}
        aria-busy={busy ? "true" : undefined}
        tabIndex={off ? -1 : rest.tabIndex}
        onClick={(event) => {
          if (off) event.preventDefault();
          else onClick?.(event);
        }}
      >
        {inside}
      </Tag>
    );
  }
  return (
    <button
      {...rest}
      {...marks}
      type={type}
      className={`kk-btn-reset ${stateClass}${className ? ` ${className}` : ""}`}
      style={{ textAlign: "center", ...merged }}
      disabled={off}
      aria-busy={busy ? "true" : undefined}
      onClick={onClick}
    >
      {inside}
    </button>
  );
}
