// The "Why not?" menu under a cost request's No (en-web-meena-cost): three reasons, one of
// which is sent with the refusal. Escape and a press outside close it, and the keyboard goes
// back to the No button (Popover does both).
import { useEffect, useRef } from "react";
import { Popover } from "@/components/ts/Popover.jsx";
import { useT } from "@/i18n/index.jsx";

const MENU = {
  position: "absolute",
  top: "46px",
  right: "0",
  zIndex: "2",
  width: "260px",
  padding: "8px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const HEADING = {
  padding: "6px 12px",
  fontSize: "13px",
  fontWeight: "500",
  color: "var(--ink-muted)",
};
const ITEM = {
  display: "flex",
  alignItems: "center",
  height: "40px",
  padding: "0 12px",
  borderRadius: "8px",
  border: "0",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
  textAlign: "left",
  cursor: "pointer",
};
const NOTE = { padding: "6px 12px", fontSize: "12px", color: "var(--ink-subtle)" };

/** The reasons the API knows, in the order drawn. */
export const REASONS = ["customer_refused", "wrong_amount", "not_needed"];

/**
 * ReasonMenu({ open, onClose, anchorRef, onPick }): `onPick(reason)` with one of REASONS.
 * `anchorRef` is the No button (a press on it does not count as outside).
 */
export default function ReasonMenu({ open, onClose, anchorRef, onPick }) {
  const t = useT();
  const first = useRef(null);

  // The keyboard starts on the first reason (Popover would pick the last button).
  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true });
  }, [open]);

  const move = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
    event.preventDefault();
  };

  return (
    <Popover
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      role="menu"
      aria-label={t("w.home.whyNot")}
      style={MENU}
      onKeyDown={move}
    >
      <span style={HEADING}>{t("w.home.whyNot")}</span>
      {REASONS.map((reason, at) => (
        <button
          key={reason}
          ref={at === 0 ? first : undefined}
          type="button"
          role="menuitem"
          className="kk-hover-surface"
          style={ITEM}
          onClick={() => onPick(reason)}
        >
          {t(`reason.${reason}`)}
        </button>
      ))}
      <span style={NOTE}>{t("w.home.whyNot.note")}</span>
    </Popover>
  );
}
