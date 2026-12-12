// What this browser can do for the voice loop. Nothing here opens the microphone.

/** The browser's own speech recognition constructor, or null. */
export function recognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/** True when the browser has its own speech recognition. */
export function hasRecognition() {
  // iOS Chrome, Firefox and Edge have the constructor, but start() always fails with "service-not-allowed".
  if (typeof navigator !== "undefined" && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent ?? "")) {
    return false;
  }
  if (typeof window !== "undefined" && window.isSecureContext === false) return false;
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

const PERMISSION_POLL_MS = 3000;

/**
 * Follow the microphone permission: `cb(state)` on every change ("granted" | "prompt" | "denied" | "unknown").
 * It listens to the browser's PermissionStatus; where that or its onchange is missing it asks again every 3 s.
 * Never throws. Returns a function that stops watching.
 * @param {(state: "granted" | "prompt" | "denied" | "unknown") => void} cb
 * @returns {() => void}
 */
export function watchMicPermission(cb) {
  let stopped = false;
  let status = null;
  let timer = null;
  let last = null;
  const emit = (state) => {
    if (stopped || state === last) return;
    last = state;
    try {
      cb?.(state);
    } catch {
      // A failing listener must not stop the watching.
    }
  };
  const poll = () => {
    if (stopped || timer) return;
    timer = setInterval(async () => emit(await micPermission()), PERMISSION_POLL_MS);
  };
  try {
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      Promise.resolve(navigator.permissions.query({ name: "microphone" })).then((found) => {
        if (stopped) return;
        if (found && "onchange" in found) {
          status = found;
          last = micState(found.state);
          found.onchange = () => emit(micState(found.state));
        } else poll();
      }, poll);
    } else poll();
  } catch {
    poll();
  }
  return () => {
    stopped = true;
    clearInterval(timer);
    try {
      if (status) status.onchange = null;
    } catch {
      // Already gone.
    }
  };
}

function micState(state) {
  return state === "granted" || state === "prompt" || state === "denied" ? state : "unknown";
}

/**
 * Ask for microphone access from a user gesture, then release the short-lived probe stream.
 * Chrome can otherwise defer its permission sheet until SpeechRecognition starts from an effect,
 * leaving hands-free stuck on “Starting…” while the prompt is hidden behind the browser window.
 * A permission that is already granted answers "granted" without opening the microphone. A refusal whose
 * permission is still "prompt" is a dismissed prompt ("dismissed": ask again); a real block is "denied".
 * @returns {Promise<"granted" | "dismissed" | "denied" | "unsupported" | "unknown">}
 */
export async function requestMicPermission() {
  if (!canRecord()) return "unsupported";
  if ((await micPermission()) === "granted") return "granted";
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return "granted";
  } catch (error) {
    if (error?.name === "NotAllowedError") {
      return (await micPermission()) === "prompt" ? "dismissed" : "denied";
    }
    return error?.name === "SecurityError" ? "denied" : "unknown";
  } finally {
    for (const track of stream?.getTracks?.() ?? []) track.stop();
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
