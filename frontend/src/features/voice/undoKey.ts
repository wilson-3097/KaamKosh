// Ctrl+Z (Cmd+Z on a Mac) anywhere but a text field: take back the newest of this session's last 5 saves.
import { undoDepth } from "@/lib/undoStack.ts";

const TEXT_FIELDS = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
// Another dialog owns the keys; the hands-free card is ours and its Undo bar sits outside it.
const OTHER_DIALOGS = '[role="dialog"]:not(.hfm), [role="alertdialog"]';

export const isMac = (): boolean =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || "");

/** Handle one keydown. `busy`: an action is on its way. Returns true when the key was taken. */
export function undoShortcut(
  event: KeyboardEvent,
  run: { busy: boolean; undo: () => void; nothing: () => void },
): boolean {
  if (event.defaultPrevented || event.isComposing || event.key?.toLowerCase() !== "z") return false;
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return false;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(TEXT_FIELDS)) return false; // the browser's own text undo
  if (document.querySelector(OTHER_DIALOGS)) return false;
  event.preventDefault();
  if (run.busy) return true;
  if (undoDepth() === 0) run.nothing();
  else run.undo();
  return true;
}
