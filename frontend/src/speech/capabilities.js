// What this browser can do for the voice loop. Nothing here opens the microphone.

/** The browser's own speech recognition constructor, or null. */
export function recognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/** True when the browser has its own speech recognition. */
export function hasRecognition() {
  return recognitionCtor() !== null;
}

/** True when the browser can record audio: MediaRecorder, getUserMedia and a secure context. */
export function canRecord() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (window.isSecureContext === false) return false;
  if (typeof window.MediaRecorder !== "function") return false;
  return typeof navigator.mediaDevices?.getUserMedia === "function";
}

/**
 * The microphone permission as the browser reports it, without asking for it.
 * @returns {Promise<"granted" | "prompt" | "denied" | "unknown">}
 */
export async function micPermission() {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
    const status = await navigator.permissions.query({ name: "microphone" });
    const state = status?.state;
    return state === "granted" || state === "prompt" || state === "denied" ? state : "unknown";
  } catch {
    // Some browsers do not know the "microphone" permission name.
    return "unknown";
  }
}

/**
 * Which engine the Speak button uses.
 * The recorder sends audio to the server's speech path; recognition sends text heard on the device.
 * @param {{ speech?: "sarvam" | "none" } | null | undefined} mode
 * @returns {"recorder" | "recognition" | null} null means there is no microphone path: show the text box.
 */
export function pickEngine(mode) {
  if (mode?.speech === "sarvam" && canRecord()) return "recorder";
  if (hasRecognition()) return "recognition";
  return null;
}
