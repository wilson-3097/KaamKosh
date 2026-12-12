// The words that say what hands-free is doing, from the provider's `handsFree.state`. One place, so the switch, the phone
// dock's hint line and the live region that announces a change all say the same thing.

/**
 * The string key for what hands-free does now. A `handsFree` value without `state` (an older fake) falls back to the
 * fields it always had.
 */
export function handsStatusKey(hf) {
  if (!hf.available) return hf.reason === "blocked" ? "voice.hf.blocked" : "voice.hf.unsupported";
  switch (hf.state) {
    case "off":
      return "voice.hf.off";
    case "needs_permission":
      return hf.error === "denied" ? "voice.hf.denied" : "voice.hf.needsPermission";
    case "error":
      return "voice.hf.errorPersist";
    case "hidden":
      return "voice.hf.hidden";
    case "busy":
      return "voice.hf.working";
    case "speaking":
      return "voice.hf.speaking";
    case "listening":
      return hf.mode === "cancel" ? "voice.hf.cancel" : "voice.hf.listening";
    case "starting":
      return "voice.hf.starting";
    default:
  }
  if (hf.error === "denied") return "voice.hf.denied";
  if (hf.error) return "voice.hf.failed";
  if (hf.mode === "cancel") return "voice.hf.cancel";
  if (hf.mode === "wake") return hf.listening ? "voice.hf.listening" : "voice.hf.starting";
  return "voice.hf.busy";
}

/** True when the person can do something about it: tap to allow the microphone, or try again. */
export function handsNeedsAction(hf) {
  return (
    Boolean(hf.on) &&
    (hf.state === "needs_permission" || hf.state === "error" || hf.error === "denied")
  );
}
