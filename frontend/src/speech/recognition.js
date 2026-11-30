// The browser's own speech recognition, as an engine for the voice loop.
// It does not open a second microphone stream for levels: on Android that breaks recognition.
import { recognitionCtor } from "@/speech/capabilities.js";
import { deferred, SpeechError } from "@/speech/errors.js";

const LEVEL_EVERY_MS = 80;
const END_GRACE_MS = 2000;
// A sentence ends after this much quiet once words came (people pause mid-sentence), or this long with no word at all.
const QUIET_MS = 3000;
const QUIET_CHECK_MS = 250;
const NOTHING_YET_MS = 8000;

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

  // The browser ends a session at the first short pause. The sentence ends only after QUIET_MS without a new word
  // (or at stop()): until then each ended session is followed by a new one and their words are joined.
  let carry = ""; // the words of the sessions that already ended
  let finalText = "";
  let lastPartial = "";
  let errorCode = null;
  let cancelled = false;
  let stopAsked = false;
  let started = false;
  let levelTimer = null;
  let graceTimer = null;
  let quietTimer = null;
  let phase = 0;
  let lift = 0;
  let lastWordAt = 0;
  const openedAt = Date.now();
  let recognition = null;

  const joined = () => [carry, finalText || lastPartial].filter(Boolean).join(" ").trim();

  function stopLevels() {
    if (levelTimer !== null) clearInterval(levelTimer);
    levelTimer = null;
  }

  function settle() {
    if (out.settled()) return;
    stopLevels();
    if (graceTimer !== null) clearTimeout(graceTimer);
    if (quietTimer !== null) clearInterval(quietTimer);
    const text = joined();
    if (cancelled) out.reject(new SpeechError("cancelled"));
    else if (errorCode && errorCode !== "not_heard") out.reject(new SpeechError(errorCode));
    else if (text) out.resolve({ text });
    else out.reject(new SpeechError("not_heard"));
  }

  function begin() {
    const mine = new Recognition();
    recognition = mine;
    mine.lang = lang;
    mine.interimResults = true;
    // One sentence at a time. Continuous mode repeats results on Android.
    mine.continuous = false;
    mine.maxAlternatives = 1;

    mine.onstart = () => {
      // once per sentence: the browser's restarts at short pauses must not restart the listening timer
      if (!started) onStart?.();
      started = true;
      if (!onLevel || levelTimer !== null) return;
      levelTimer = setInterval(() => {
        phase += 0.55;
        lift *= 0.85;
        const wave = 0.22 + 0.12 * Math.sin(phase) + 0.08 * Math.sin(phase * 2.3);
        onLevel(Math.max(0.06, Math.min(1, wave + lift + Math.random() * 0.12)));
      }, LEVEL_EVERY_MS);
    };

    mine.onresult = (event) => {
      if (recognition !== mine) return;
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
      lastWordAt = Date.now();
      const text = joined();
      if (text) onPartial?.(text);
    };

    mine.onerror = (event) => {
      // "aborted" follows our own stop or cancel; "no-speech" is only a quiet session: the end event decides.
      if (event.error === "aborted" || event.error === "no-speech") return;
      errorCode = ERROR_CODES[event.error] ?? "failed";
    };

    mine.onend = () => {
      if (recognition !== mine) return;
      const now = Date.now();
      const heard = joined() !== "";
      const keepGoing =
        !stopAsked &&
        !cancelled &&
        !errorCode &&
        (heard ? now - lastWordAt < QUIET_MS : now - openedAt < NOTHING_YET_MS);
      if (!keepGoing) {
        settle();
        return;
      }
      carry = joined();
      finalText = "";
      lastPartial = "";
      try {
        begin();
      } catch {
        settle();
      }
    };

    mine.start();
  }

  function finish() {
    if (out.settled()) return out.promise;
    stopAsked = true;
    try {
      recognition.stop();
    } catch {
      settle();
    }
    // Some browsers never send the end event after stop().
    if (graceTimer === null) graceTimer = setTimeout(settle, END_GRACE_MS);
    return out.promise;
  }

  try {
    begin();
  } catch {
    errorCode = "failed";
    settle();
  }
  // The browser's own end can come many seconds after the last word (a new session waits for speech): the sentence
  // ends QUIET_MS after the last word whatever the browser is doing.
  quietTimer = setInterval(() => {
    if (!stopAsked && joined() && Date.now() - lastWordAt >= QUIET_MS) finish();
  }, QUIET_CHECK_MS);

  return {
    result: out.promise,
    /** Finish: the sentence heard so far is the result. */
    stop: finish,
    /** Throw the sentence away. */
    cancel() {
      if (out.settled()) return;
      cancelled = true;
      try {
        recognition?.abort();
      } catch {
        // Nothing to abort.
      }
      settle();
    },
  };
}
