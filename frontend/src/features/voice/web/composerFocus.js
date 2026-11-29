// One voice panel is on screen at a time. It registers how to put the keyboard in its text box, so
// the mic dialog's "Type instead" can do that without knowing the panel.
let focus = null;

/** VoicePanel calls this while mounted. Returns the function that takes the registration back. */
export function registerComposer(next) {
  focus = next;
  return () => {
    if (focus === next) focus = null;
  };
}

/** Put the keyboard in the panel's text box. True when a panel took it. */
export function focusComposer() {
  if (!focus) return false;
  focus();
  return true;
}
