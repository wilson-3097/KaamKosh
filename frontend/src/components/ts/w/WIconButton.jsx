// The web icon-only button on a light surface. Lifted from en-web-imran-customer: the 28px pencil
// at the right of each field card's label row ("Edit Finding", "Edit Amount").
// The dark 40px send button is SendButton40 in ./dark/DarkButton.jsx.
import { Icon } from "@/components/ts/Icon.jsx";

// en-web-imran-customer "Edit Finding".
const EDIT_28 = {
  display: "inline-flex",
  width: "28px",
  height: "28px",
  alignItems: "center",
  justifyContent: "center",
  border: "0",
  borderRadius: "6px",
  background: "transparent",
  cursor: "pointer",
};

/**
 * WIconButton({ variant = "edit28", icon = "pencil", label, disabled = false, onClick, ...rest })
 * A <button type="button"> named by `label` (aria-label, required). Icon 14px, stroke
 * var(--ink-muted), width 1.75.
 */
export function WIconButton({
  variant = "edit28",
  icon = "pencil",
  label,
  disabled = false,
  onClick,
  ...rest
}) {
  return (
    <button
      {...rest}
      type="button"
      aria-label={label}
      data-variant={variant}
      className={disabled ? "kk-disabled" : "kk-hover-surface"}
      style={EDIT_28}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
    </button>
  );
}
