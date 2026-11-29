// The web button on a light surface. Lifted from en-web-imran-jobs (Export: secondary 40;
// Received: secondary 32; Hisaab: ghost 32 as a link), en-web-meena-home (OK all: primary 40;
// All job cards: secondary 40 as a link; No: secondary 32 as a link), en-web-raju-mywork (Open page:
// primary 40 as a link), en-web-login (Log in: primary 44 block), en-web-imran-ask (Clear: ghost 40)
// and en-web-raju-job141 (Show removed: ghost 32).
// The artboards write an <a> without "font-family: inherit; cursor: pointer" and a <button> with
// them appended; each element below carries its own string.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-web-meena-home "All job cards" (an <a>).
const SECONDARY_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-meena-home "No" (an <a>): the 40 string with height 32px and padding 0 12px.
const SECONDARY_32_A = { ...SECONDARY_40_A, height: "32px", padding: "0 12px" };
// en-web-raju-mywork "Open page" (an <a>).
const PRIMARY_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  color: "#ffffff",
  border: "1px solid var(--primary)",
  boxShadow: "var(--shadow-primary)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-login "Log in": the primary 40 string followed by "width: 100%; height: 44px".
const PRIMARY_44_A = { ...PRIMARY_40_A, width: "100%", height: "44px" };
// en-web-imran-ask "Clear" (drawn as a <button>; this is its string without the two button
// declarations): transparent fill, transparent border, no shadow.
const GHOST_40_A = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "transparent",
  color: "var(--ink)",
  border: "1px solid transparent",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-imran-jobs "Hisaab" (an <a>): the ghost 40 string with height 32px and padding 0 12px.
const GHOST_32_A = { ...GHOST_40_A, height: "32px", padding: "0 12px" };

// A <button> appends these two declarations, as every artboard does.
const AS_BUTTON = { fontFamily: "inherit", cursor: "pointer" };

const LOOK = {
  primary: { 40: PRIMARY_40_A, 44: PRIMARY_44_A },
  secondary: { 40: SECONDARY_40_A, 32: SECONDARY_32_A },
  ghost: { 40: GHOST_40_A, 32: GHOST_32_A },
};
// The stretched form shares a row equally (flex written first, as on the dark buttons).
const STRETCH = { flex: "1 1 0" };

/**
 * WButton({ variant = "secondary", size = 40, stretch = false, icon, as, to, state, href,
 *   busy = false, disabled = false, type = "button", style, onClick, children, ...rest })
 * variant "primary" (sizes 40, 44), "secondary" (40, 32), "ghost" (40, 32).
 * Element: a router <Link> when `to` is given, an <a> when `href` is given, else a <button>.
 * `as` = "button" | "link" | "a" forces the element. `icon` is an icon name drawn 16px, stroke width 2,
 * in the label colour, before the label. `busy` and `disabled` stop the action and dim the button.
 */
export function WButton({
  variant = "secondary",
  size = 40,
  stretch = false,
  icon,
  as,
  to,
  state,
  href,
  busy = false,
  disabled = false,
  type = "button",
  style,
  onClick,
  children,
  ...rest
}) {
  const sizes = LOOK[variant] ?? LOOK.secondary;
  const key = sizes[size] ? size : 40;
  const look = sizes[key];
  const off = disabled || busy;
  const element = as ?? (to !== undefined ? "link" : href !== undefined ? "a" : "button");
  const hover = variant === "primary" ? "kk-hover-primary" : "kk-hover-surface";
  const className = off ? "kk-disabled" : hover;
  const marks = { "data-variant": variant, "data-size": String(key) };
  const inside = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={16}
          stroke={variant === "primary" ? "#ffffff" : "var(--ink)"}
          strokeWidth={2}
        />
      ) : null}
      {children}
    </>
  );

  if (element === "button") {
    return (
      <button
        {...rest}
        {...marks}
        type={type}
        className={className}
        style={{ ...(stretch ? STRETCH : null), ...look, ...AS_BUTTON, ...style }}
        disabled={off}
        aria-busy={busy ? "true" : undefined}
        onClick={onClick}
      >
        {inside}
      </button>
    );
  }
  const Tag = element === "link" ? Link : "a";
  const target = element === "link" ? { to, state } : { href };
  return (
    <Tag
      {...rest}
      {...target}
      {...marks}
      className={className}
      style={{ ...(stretch ? STRETCH : null), ...look, ...style }}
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
