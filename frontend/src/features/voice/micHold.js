// A screen that records by itself (the Ask box) holds the microphone: the wake listener stands aside until it lets go.
// A tiny shared counter, so the voice loop and any recorder need no wiring between them.
let holds = 0;
const listeners = new Set();

/** True while someone holds the microphone. */
export function micHeld() {
  return holds > 0;
}

/** Hold the microphone. Returns the function that lets go (safe to call twice). */
export function holdMic() {
  holds += 1;
  let released = false;
  for (const listener of [...listeners]) listener(true);
  return () => {
    if (released) return;
    released = true;
    holds = Math.max(0, holds - 1);
    for (const listener of [...listeners]) listener(holds > 0);
  };
}

/** Follow the hold: `listener(held)` on every change. Returns the function that stops following. */
export function onMicHold(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
