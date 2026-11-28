// The browser's own speech recognition, as an engine for the voice loop.
// It does not open a second microphone stream for levels: on Android that breaks recognition.
import { recognitionCtor } from "@/speech/capabilities.js";
import { deferred, SpeechError } from "@/speech/errors.js";

const LEVEL_EVERY_MS = 80;
const END_GRACE_MS = 2000;

const ERROR_CODES = {
  "not-allowed": "denied",
  "service-not-allowed": "denied",
  "no-speech": "not_heard",
  network: "network",
};

/**
 * Start listening.
 * @param {object} [options]
 * @param {"hi-IN" | "en-IN"} [options.lang]
 * @param {() => void} [options.onStart] called once the browser is really listening
 * @param {(level: number) => void} [options.onLevel] a gentle made-up level, 0..1, while listening
 * @param {(text: string) => void} [options.onPartial] the sentence so far
 * @returns {{ result: Promise<{ text: string }>, stop: () => Promise<{ text: string }>, cancel: () => void }}
 *   `result` settles after `stop()`, or by itself when the browser stops after a pause. It rejects
 *   with a SpeechError: "denied", "not_heard", "network", "failed" or "cancelled".
 */
export function start({ lang = "hi-IN", onStart, onLevel, onPartial } = {}) {
  const out = deferred();
  const Recognition = recognitionCtor();
  if (!Recognition) {
    out.reject(new SpeechError("failed"));
    return { result: out.promise, stop: () => out.promise, cancel() {} };
  }

  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  // One sentence at a time. Continuous mode repeats results on Android.
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let finalText = "";
  let lastPartial = "";
  let errorCode = null;
  let cancelled = false;
  let levelTimer = null;
  let graceTimer = null;
  let phase = 0;
  let lift = 0;

  function stopLevels() {
    if (levelTimer !== null) clearInterval(levelTimer);
    levelTimer = null;
  }

  function settle() {
    if (out.settled()) return;
    stopLevels();
    if (graceTimer !== null) clearTimeout(graceTimer);
    const text = (finalText || lastPartial).trim();
    if (cancelled) out.reject(new SpeechError("cancelled"));
    else if (errorCode && errorCode !== "not_heard") out.reject(new SpeechError(errorCode));
    else if (text) out.resolve({ text });
    else out.reject(new SpeechError("not_heard"));
  }

  recognition.onstart = () => {
    onStart?.();
    if (!onLevel || levelTimer !== null) return;
    levelTimer = setInterval(() => {
      phase += 0.55;
      lift *= 0.85;
      const wave = 0.22 + 0.12 * Math.sin(phase) + 0.08 * Math.sin(phase * 2.3);
      onLevel(Math.max(0.06, Math.min(1, wave + lift + Math.random() * 0.12)));
    }, LEVEL_EVERY_MS);
  };

  recognition.onresult = (event) => {
    let finals = "";
    let interim = "";
    for (let i = 0; i < event.results.length; i += 1) {
      const piece = event.results[i];
      const said = piece[0]?.transcript ?? "";
      if (piece.isFinal) finals += said;
      else interim += said;
    }
    finalText = finals.trim();
    lastPartial = `${finals}${interim}`.trim();
    lift = 0.4;
    if (lastPartial) onPartial?.(lastPartial);
  };

  recognition.onerror = (event) => {
    // "aborted" follows our own stop or cancel; the end event settles it.
    if (event.error === "aborted") return;
    errorCode = ERROR_CODES[event.error] ?? "failed";
  };

  recognition.onend = settle;

  try {
    recognition.start();
  } catch {
    errorCode = "failed";
    settle();
  }

  return {
    result: out.promise,
    /** Finish: the sentence heard so far is the result. */
    stop() {
      if (out.settled()) return out.promise;
      try {
        recognition.stop();
      } catch {
        settle();
      }
      // Some browsers never send the end event after stop().
      if (graceTimer === null) graceTimer = setTimeout(settle, END_GRACE_MS);
      return out.promise;
    },
    /** Throw the sentence away. */
    cancel() {
      if (out.settled()) return;
      cancelled = true;
      try {
        recognition.abort();
      } catch {
        // Nothing to abort.
      }
      settle();
    },
  };
}
