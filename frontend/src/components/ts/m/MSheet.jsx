// The phone's bottom sheet: scrim, white sheet with the top corners rounded, grabber. It lives
// inside the phone column, never the whole viewport. Lifted from en-reply-saved (gap 16) and
// en-salim-history / en-meena-job137 (gap 14).
import { createContext, useContext } from "react";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM } from "@/components/ts/tokens.js";

/**
 * The element of the phone column (the 390px box with position: relative). The phone shell
 * provides it; every bottom sheet is drawn inside it.
 */
export const ColumnHostContext = createContext(null);

/** The phone column element, or null outside a phone shell (the sheet then lands in <body>). */
export function useColumnHost() {
  return useContext(ColumnHostContext);
}

const SCRIM_BOX = { position: "absolute", inset: "0", background: SCRIM };
// en-reply-saved.
const SHEET_16 = {
  position: "absolute",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "10px 20px 24px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
// en-salim-history, en-meena-job137: the same string with gap 14px.
const SHEET_14 = {
  position: "absolute",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "10px 20px 24px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};
const GRABBER = {
  alignSelf: "center",
  width: "40px",
  height: "4px",
  borderRadius: "999px",
  background: "var(--fill-rest)",
};
// Not drawn: a long sheet scrolls inside the column, and the home bar is kept clear.
const UNDRAWN = { "--pb": "24px", maxHeight: "calc(100% - 48px)" };

/** MGrabber(): the grey handle at the top of a bottom sheet. Decoration only. */
export function MGrabber() {
  return <div aria-hidden="true" data-part="grabber" style={GRABBER} />;
}

/**
 * MBottomSheet({ open, onClose, scrimTap: "close"|"none", gap: "16px"|"14px", label, labelledBy,
 * scrimLabel, fallbackFocus, host, keyboardInset, children }).
 * A modal dialog inside the phone column: focus stays in it, Escape calls onClose, and a tap on
 * the scrim calls onClose unless scrimTap is "none". Name it with `labelledBy` (the id of its
 * title) or with `label`. `scrimLabel` makes the scrim a button with that name (see Modal). It draws the grabber itself: children start under it.
 * `host` overrides the column from ColumnHostContext. `keyboardInset` (px, from
 * useKeyboardInset()) lifts the sheet above the on-screen keyboard.
 */
export function MBottomSheet({
  open,
  onClose,
  scrimTap = "close",
  gap = "16px",
  label,
  labelledBy,
  scrimLabel,
  fallbackFocus,
  host,
  keyboardInset = 0,
  children,
}) {
  const column = useColumnHost();
  const look = gap === "14px" ? SHEET_14 : SHEET_16;
  const inset = Math.round(keyboardInset);
  // While the keyboard is up the sheet also gets shorter, so its top stays inside the column.
  const lifted =
    keyboardInset > 0
      ? { bottom: `${inset}px`, maxHeight: `calc(100% - 48px - ${inset}px)` }
      : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      host={host ?? column}
      label={label}
      labelledBy={labelledBy}
      scrim={SCRIM_BOX}
      scrimTap={scrimTap}
      scrimLabel={scrimLabel}
      fallbackFocus={fallbackFocus}
    >
      <div
        data-part="sheet"
        className="kk-sheet-up kk-safe-bottom kk-scroll"
        style={{ ...look, ...UNDRAWN, ...lifted }}
      >
        <MGrabber />
        {children}
      </div>
    </Modal>
  );
}
