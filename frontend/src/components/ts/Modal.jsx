import { Dialog } from "radix-ui";
import { useLayoutEffect, useRef } from "react";

/**
 * Behaviour of a modal layer, no look of its own: a Radix Dialog portalled into `host` (the phone
 * column or the web root element), with a focus trap, Escape to close and a scrim.
 * `scrim` is a colour (SCRIM, SCRIM_WEB) or a style object for the scrim; `scrimTap` is "close"
 * (a tap on the scrim calls `onClose`) or "none". Name the layer with `labelledBy` (the id of its
 * heading) or with `label`. `scrimLabel` (optional, with scrimTap "close"): the scrim is then a
 * button with that accessible name (a closable scrim named "Close"); without it the scrim is a
 * plain div. `fallbackFocus` (optional, a function returning an element): where the keyboard goes on close
 * when the opener is gone (a button that unmounted, as the type dock's Send does). The dialog carries aria-modal="true". The children draw the sheet or the dialog themselves.
 */
export function Modal({
  open,
  onClose,
  host,
  label,
  labelledBy,
  scrim,
  scrimTap = "close",
  scrimLabel,
  fallbackFocus,
  children,
}) {
  const returnTo = useRef(null);
  // Radix has no Trigger here, so it cannot restore focus itself: remember the opener.
  useLayoutEffect(() => {
    if (open) returnTo.current = document.activeElement;
  }, [open]);
  const scrimStyle =
    typeof scrim === "string" ? { position: "absolute", inset: "0", background: scrim } : scrim;
  return (
    <Dialog.Root
      open={Boolean(open)}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <Dialog.Portal container={host ?? undefined}>
        {scrimLabel && scrimTap === "close" ? (
          // No onClick: Radix's pointer-down-outside already calls onOpenChange(false).
          <Dialog.Overlay asChild>
            <button
              type="button"
              tabIndex={-1}
              aria-label={scrimLabel}
              data-part="scrim"
              className="kk-btn-reset kk-fade-in"
              style={scrimStyle}
            />
          </Dialog.Overlay>
        ) : (
          <Dialog.Overlay data-part="scrim" className="kk-fade-in" style={scrimStyle} />
        )}
        <Dialog.Content
          aria-describedby={undefined}
          tabIndex={-1}
          aria-modal="true"
          // The canvas draws no ring on open: focus starts on the dialog itself, not its first control.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
          }}
          {...(labelledBy ? { "aria-labelledby": labelledBy } : {})}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const el = returnTo.current;
            const target = el?.isConnected && el !== document.body ? el : fallbackFocus?.();
            target?.focus?.({ preventScroll: true });
          }}
          onPointerDownOutside={scrimTap === "none" ? (event) => event.preventDefault() : undefined}
          // A zero-height block, not display: contents: an element with no box cannot take focus.
          style={{ display: "block", height: "0", outline: "none" }}
        >
          {labelledBy ? null : (
            <Dialog.Title
              style={{
                position: "absolute",
                width: "1px",
                height: "1px",
                overflow: "hidden",
                clip: "rect(0 0 0 0)",
              }}
            >
              {label}
            </Dialog.Title>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
