// The two phone icon-only buttons. Lifted from en-imran-job (the pencil beside a field value) and
// en-type-mode ("Speak instead" beside Send).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";

// en-imran-job: drawn as a <button> (border-box by default), so it is 40px outside.
const GHOST_40 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "40px",
  height: "40px",
  margin: "-8px -8px -8px 0",
  border: "0",
  borderRadius: "8px",
  background: "transparent",
  cursor: "pointer",
};
// en-type-mode: drawn as an <a> (content-box), so it is 58px outside. A <button> is border-box
// by default: the last declaration keeps the drawn box. It is the only one the artboard lacks.
const SQUARE_56 = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  flex: "none",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
  boxSizing: "content-box",
};

const BY = {
  ghost40: { look: GHOST_40, icon: "pencil", size: 18, stroke: "var(--ink-muted)", reset: false },
  square56: { look: SQUARE_56, icon: "mic", size: 24, stroke: "var(--ink)", reset: true },
};

/**
 * MIconButton({ variant: "ghost40"|"square56", icon, label, to, state, disabled, style, ...rest }).
 * `label` is the aria-label (required, from strings). `icon` defaults to the drawn one: pencil
 * for ghost40, mic for square56. A <button type="button">, or a router Link with `to`.
 */
export function MIconButton({ variant = "ghost40", icon, label, to, state, style, ...rest }) {
  const spec = BY[variant] ?? BY.ghost40;
  const merged = style ? { ...spec.look, ...style } : spec.look;
  const glyph = (
    <Icon name={icon ?? spec.icon} size={spec.size} stroke={spec.stroke} strokeWidth={1.75} />
  );
  if (to !== undefined) {
    return (
      <Link
        {...rest}
        to={to}
        state={state}
        aria-label={label}
        data-variant={variant}
        className="kk-hover-surface"
        style={merged}
      >
        {glyph}
      </Link>
    );
  }
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      data-variant={variant}
      className={spec.reset ? "kk-btn-reset kk-hover-surface" : "kk-hover-surface"}
      style={merged}
    >
      {glyph}
    </button>
  );
}
