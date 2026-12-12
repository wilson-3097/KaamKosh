// The browser's own speech recognition, as an engine for the voice loop.
// It does not open a second microphone stream for levels: on Android that breaks recognition.
import { recognitionCtor } from "@/speech/capabilities.js";
import { deferred, SpeechError, serviceNotAllowedCode } from "@/speech/errors.js";

const LEVEL_EVERY_MS = 80;
const PARTIAL_EVERY_MS = 80;
const END_GRACE_MS = 2000;
// A sentence ends after this much quiet once words came (people pause mid-sentence), or this long with no word at all.
const QUIET_MS = 2000;
const QUIET_CHECK_MS = 250;
const NOTHING_YET_MS = 8000;
// A display-only listener starts again after an ended session, not in a tight loop.
const DISPLAY_RESTART_MS = 100;

const ERROR_CODES = {
  "not-allowed": "denied",
  "no-speech": "not_heard",
  network: "network",
};

const tidy = (text) => text.replace(/\s+/g, " ").trim();
const words = (...parts) => tidy(parts.filter(Boolean).join(" "));

/**
 * The text of one recogniser session, from its WHOLE result list: every final result, then the interim tail.
 * Browsers that repeat earlier finals in each event (Android, Safari) cannot duplicate words this way.
 * @returns {{ finals: string, interim: string }}
 */
export function textOfResults(results) {
  const finals = [];
  const interim = [];
  for (let i = 0; i < (results?.length ?? 0); i += 1) {
    const piece = results[i];
    const said = tidy(String(piece?.[0]?.transcript ?? ""));
    if (!said) continue;
    (piece.isFinal ? finals : interim).push(said);
  }
  return { finals: finals.join(" "), interim: interim.join(" ") };
}

/**
 * Start listening.
 * @param {object} [options]
 * @param {string} [options.lang] a browser tag: "en-IN", "hi-IN", "kn-IN", "bn-IN" or "ta-IN"
 * @param {() => void} [options.onStart] called once the browser is really listening
 * @param {(level: number) => void} [options.onLevel] a gentle made-up level, 0..1, while listening
 * @param {(text: string) => void} [options.onPartial] the sentence so far, at most every 80 ms, the last one always
 * @param {boolean} [options.continuous] the browser's continuous mode (default false: Android repeats results in it)
 * @param {boolean} [options.display] a display-only preview: no quiet-timer finish, a new session whenever the
 *   browser ends one, until cancel() (or stop())
 * @returns {{ result: Promise<{ text: string }>, stop: () => Promise<{ text: string }>, cancel: () => void }}
 *   `result` settles after `stop()`, or by itself when the sentence ends after a pause (not in display mode). It
 *   rejects with a SpeechError: "denied", "unsupported", "not_heard", "network", "failed" or "cancelled".
 */
export function start({
  lang = "hi-IN",
  onStart,
  onLevel,
  onPartial,
  continuous = false,
  display = false,
} = {}) {
  const out = deferred();
  const Recognition = recognitionCtor();
  if (!Recognition) {
    out.reject(new SpeechError("failed"));
    return { result: out.promise, stop: () => out.promise, cancel() {} };
  }

  // The browser ends a session at the first short pause. The sentence ends only after QUIET_MS without a new word
  // (or at stop()): until then each ended session is followed by a new one and their words are joined.
  let carry = ""; // the final words of the sessions that already ended (never an interim tail)
  let sessionFinals = "";
  let sessionInterim = "";
  let errorCode = null;
  let cancelled = false;
  let stopAsked = false;
  let started = false;
  let levelTimer = null;
  let graceTimer = null;
  let quietTimer = null;
  let restartTimer = null;
  let partialTimer = null;
  let partialAt = 0;
  let partialSent = "";
  let phase = 0;
  let lift = 0;
  let lastWordAt = 0;
  let seq = 0; // the number of the live session: events of an older recogniser object are ignored
  const openedAt = Date.now();
  let recognition = null;

  const joined = () => words(carry, sessionFinals, sessionInterim);

  function stopLevels() {
    if (levelTimer !== null) clearInterval(levelTimer);
    levelTimer = null;
  }

  // Partial text goes out at most every PARTIAL_EVERY_MS; flushPartial sends what is waiting now.
  function sendPartial() {
    if (partialTimer !== null) clearTimeout(partialTimer);
    partialTimer = null;
    const text = joined();
    if (!text || text === partialSent) return;
    partialSent = text;
    partialAt = Date.now();
    onPartial?.(text);
  }

  function showPartial() {
    const wait = PARTIAL_EVERY_MS - (Date.now() - partialAt);
    if (wait <= 0) sendPartial();
    else if (partialTimer === null) partialTimer = setTimeout(sendPartial, wait);
  }

  function settle() {
    if (out.settled()) return;
    seq += 1; // nothing from the browser counts any more
    stopLevels();
    for (const timer of [graceTimer, restartTimer]) if (timer !== null) clearTimeout(timer);
    if (quietTimer !== null) clearInterval(quietTimer);
    if (!cancelled) sendPartial();
    else if (partialTimer !== null) clearTimeout(partialTimer);
    partialTimer = null;
    const text = joined();
    if (cancelled) out.reject(new SpeechError("cancelled"));
    else if (errorCode && errorCode !== "not_heard") out.reject(new SpeechError(errorCode));
    else if (text) out.resolve({ text });
    else out.reject(new SpeechError("not_heard"));
  }

  function begin() {
    const mine = new Recognition();
    seq += 1;
    const number = seq;
    const live = () => number === seq && recognition === mine;
    recognition = mine;
    sessionFinals = "";
    sessionInterim = "";
    mine.lang = lang;
    mine.interimResults = true;
    mine.continuous = continuous;
    mine.maxAlternatives = 1;

    mine.onstart = () => {
      if (!live()) return;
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
      if (!live()) return;
      const { finals, interim } = textOfResults(event.results);
      sessionFinals = finals;
      sessionInterim = interim;
      lift = 0.4;
      lastWordAt = Date.now();
      showPartial();
    };

    mine.onerror = (event) => {
      if (!live()) return;
      // "aborted" follows our own stop or cancel; "no-speech" is only a quiet session: the end event decides.
      if (event.error === "aborted" || event.error === "no-speech") return;
      errorCode =
        event.error === "service-not-allowed"
          ? serviceNotAllowedCode()
          : (ERROR_CODES[event.error] ?? "failed");
    };

    mine.onend = () => {
      if (!live()) return;
      const now = Date.now();
      const heard = joined() !== "";
      const keepGoing =
        !stopAsked &&
        !cancelled &&
        !errorCode &&
        (display || (heard ? now - lastWordAt < QUIET_MS : now - openedAt < NOTHING_YET_MS));
      if (!keepGoing) {
        settle();
        return;
      }
      sendPartial(); // the last words of this session reach the screen before the next one starts
      carry = words(carry, sessionFinals);
      sessionFinals = "";
      sessionInterim = "";
      seq += 1; // this object is done: a late event from it is ignored
      const again = () => {
        restartTimer = null;
        if (out.settled() || stopAsked || cancelled) return;
        try {
          begin();
        } catch {
          settle();
        }
      };
      if (display) restartTimer = setTimeout(again, DISPLAY_RESTART_MS);
      else again();
    };

    mine.start();
  }

  function finish() {
    if (out.settled()) return out.promise;
    stopAsked = true;
    if (restartTimer !== null) {
      // between two sessions: nothing is running to stop
      clearTimeout(restartTimer);
      restartTimer = null;
      settle();
      return out.promise;
    }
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
  // ends QUIET_MS after the last word whatever the browser is doing. A display-only preview never ends this way.
  if (!display) {
    quietTimer = setInterval(() => {
      if (!stopAsked && joined() && Date.now() - lastWordAt >= QUIET_MS) finish();
    }, QUIET_CHECK_MS);
  }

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
