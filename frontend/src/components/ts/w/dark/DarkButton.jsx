// Buttons on the dark panel. Lifted from en-web-voice-states (Undo / OK and the other reply
// buttons, both flex: 1 1 0; the 52px mic; the 40px send) and en-web-salim-history ("Open job 141",
// a dark secondary drawn as an <a>).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { IconSwap } from "@/components/ts/IconSwap.tsx";

// en-web-salim-history "Open job 141" (an <a>): no font-family, no cursor.
const SECONDARY_A = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--line-a-dark)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  color: "#ffffff",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};
// en-web-voice-states "Undo" (a <button>): the <a> string with the two button declarations.
const SECONDARY = { ...SECONDARY_A, fontFamily: "inherit", cursor: "pointer" };
// en-web-voice-states "OK" (a <button>): teal, with the primary shadow.
const PRIMARY = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  border: "1px solid var(--primary)",
  color: "#ffffff",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
  cursor: "pointer",
};
// Not drawn as a link; the PRIMARY string without the two button declarations.
const PRIMARY_A = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--primary)",
  border: "1px solid var(--primary)",
  color: "#ffffff",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
};

const MIC_52 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "52px",
  height: "52px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary)",
  border: "0",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
const SEND_40 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  borderRadius: "8px",
  border: "0",
  background: "var(--shell-high)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  color: "#ffffff",
  cursor: "pointer",
};

/**
 * DarkButton({ variant = "primary", icon, to, state, href, busy = false, disabled = false,
 *   onClick, children, ...rest })
 * variant "primary" (teal) | "secondary" (#222 on the dark card). Both stretch (flex: 1 1 0), so
 * two share a row and one fills it. A router <Link> with `to`, an <a> with `href`, else a
 * <button type="button">. `icon`: 16px, white, width 2, before the label.
 */
export function DarkButton({
  variant = "primary",
  icon,
  to,
  state,
  href,
  busy = false,
  disabled = false,
  onClick,
  children,
  ...rest
}) {
  const primary = variant === "primary";
  const off = disabled || busy;
  const className = off ? "kk-disabled" : primary ? "kk-hover-primary" : "kk-hover-dark";
  const inside = (
    <>
      {icon ? <Icon name={icon} size={16} stroke="#ffffff" strokeWidth={2} /> : null}
      {children}
    </>
  );
  if (to !== undefined || href !== undefined) {
    const Tag = to !== undefined ? Link : "a";
    const target = to !== undefined ? { to, state } : { href };
    return (
      <Tag
        {...rest}
        {...target}
        data-variant={variant}
        className={className}
        style={primary ? PRIMARY_A : SECONDARY_A}
        aria-disabled={off ? "true" : undefined}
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
      type="button"
      data-variant={variant}
      className={className}
      style={primary ? PRIMARY : SECONDARY}
      disabled={off}
      aria-busy={busy ? "true" : undefined}
      onClick={onClick}
    >
      {inside}
    </button>
  );
}

/**
 * MicButton52({ label, disabled = false, active = false, onClick, ...rest })
 * The round teal mic of the panel: a <button type="button" aria-label={label}>, mic 24px white.
 */
export function MicButton52({ label, disabled = false, active = false, onClick, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      className={disabled ? "kk-disabled" : "kk-hover-primary"}
      style={MIC_52}
      disabled={disabled}
      onClick={onClick}
    >
      <IconSwap
        icon="mic"
        activeIcon="square"
        active={active}
        size={24}
        style={{ color: "#ffffff" }}
      />
    </button>
  );
}

/**
 * SendButton40({ label, disabled = false, busy = false, onClick, ...rest })
 * The square send button inside DarkComposer: <button type="button" aria-label={label}>,
 * send 18px white, width 1.75.
 */
export function SendButton40({ label, disabled = false, busy = false, onClick, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      className={disabled ? "kk-disabled" : undefined}
      style={SEND_40}
      disabled={disabled}
      onClick={onClick}
    >
      <IconSwap
        icon="send"
        activeIcon="clock"
        active={busy}
        size={18}
        strokeWidth={1.75}
        style={{ color: "#ffffff" }}
      />
    </button>
  );
}
