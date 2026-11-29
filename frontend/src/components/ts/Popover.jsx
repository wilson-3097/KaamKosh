import { useEffect, useRef } from "react";

/**
 * A non-modal layer (the web account menu, the reason menu): no scrim, no look of its own.
 * Escape and a press outside close it; opening, or a new `focusKey` (its inside changed), moves
 * the keyboard to its main button (the last one, or the first with initialFocus="first") unless something inside already has it or a box
 * elsewhere is being typed in; closing gives the keyboard back to `anchorRef`.
 * `divProps` (style, role, aria-label, id, ...) land on the layer's div.
 */
export function Popover({
  open,
  onClose,
  anchorRef,
  focusKey,
  initialFocus = "last",
  children,
  ...divProps
}) {
  const card = useRef(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new focusKey means a new inside
  useEffect(() => {
    const node = card.current;
    if (!open || !node) return;
    const active = document.activeElement;
    if (active && active !== node && node.contains(active)) return;
    if (active?.matches?.("input, textarea, select, [contenteditable='true']")) return;
    const buttons = node.querySelectorAll("button:not([disabled])");
    const target = initialFocus === "first" ? buttons[0] : buttons[buttons.length - 1];
    (target ?? node).focus({ preventScroll: true });
  }, [open, focusKey]);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    return () => {
      const target = anchorRef?.current ?? before;
      const now = document.activeElement;
      if (now && now !== document.body && now !== target) return;
      if (target?.isConnected && target !== document.body) target.focus?.({ preventScroll: true });
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event) => {
      const node = card.current;
      if (!node || node.contains(event.target)) return;
      if (anchorRef?.current?.contains(event.target)) return;
      onClose();
    };
    // Tabbing out of the layer closes it, so the keyboard is never left on the page body.
    const node = card.current;
    const onFocusOut = (event) => {
      if (node.contains(event.relatedTarget)) return;
      if (anchorRef?.current?.contains(event.relatedTarget)) return;
      onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    node.addEventListener("focusout", onFocusOut);
    return () => {
      node.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;
  const role = divProps.role ?? "dialog";
  return (
    <div
      ref={card}
      tabIndex={-1}
      role="dialog"
      aria-modal={role === "dialog" ? "false" : undefined}
      data-part="popover"
      className="kk-fade-in"
      {...divProps}
    >
      {children}
    </div>
  );
}
