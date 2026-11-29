// Hands-free: hear the wake phrase "Hey KaamKosh" and, while a read-back waits, a spoken "hata do".
// The matching is pure (tested without a browser); `listen` wraps the browser's continuous recognition.
import { recognitionCtor } from "@/speech/capabilities.js";

// "hey / okay / हे" then "kaam kosh", in the spellings a recogniser gives a word it does not know ("come cash",
// "kam kosh", "काम कोश"). The brand said as one word ("kaamkosh") needs no "hey".
const HEY = "(?:hey|hay|hi|hai|hello|ok|okay|ओके|ओ\\s?के|हे|हेय|हाय|है)";
const KAAM = "(?:kaam|kam|kaan|kham|come|calm|com|cam|cum|kum|karm|karam|kamm|काम|कम|कॉम|कौम)";
const KOSH =
  "(?:kosh|kosha|koash|cosh|cash|kash|kush|gosh|kos|koss|koch|कोष|कोश|कोस|कॉश|कौश|कैश|कश|कुश)";
const WAKE = new RegExp(
  `(?:^|[\\s,.!?;:])(?:${HEY}[\\s,.-]*${KAAM}[\\s-]*${KOSH}|(?:kaamkosh|kamkosh|kaamkosha|कामकोष|कामकोश|काम\\s?कोष|काम\\s?कोश))(?=$|[\\s,.!?;:])`,
  "iu",
);
const EDGE = /^[\s,.!?;:\-–—।]+/u;
const CANCEL_WORDS = new Set(
  "hata hatao hataiye undo nahi nahin nai cancel ruko galat रद्द हटा हटाओ हटाइए नहीं नही रुको गलत".split(
    " ",
  ),
);

/**
 * The wake phrase in a heard text: `{ rest }` is whatever was said after it in the same breath ("" when
 * nothing), or null when the phrase was not said.
 */
export function matchWake(text) {
  const said = String(text ?? "");
  const m = WAKE.exec(said);
  if (!m) return null;
  return {
    rest: said
      .slice(m.index + m[0].length)
      .replace(EDGE, "")
      .trim(),
  };
}

/** A short spoken "hata do" / "undo" / "nahi": at most four words, one of them a cancel word. */
export function isCancel(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .replace(/[.,!?;:।]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
  return words.length > 0 && words.length <= 4 && words.some((w) => CANCEL_WORDS.has(w));
}

/**
 * Fires once per wake phrase: after a hit it ignores everything until `rearm()`, and even then waits out the
 * cooldown, so an echo or a repeated result cannot start two sentences.
 */
export function createWakeGate({ cooldownMs = 2500, now = () => Date.now() } = {}) {
  let armed = true;
  let last = Number.NEGATIVE_INFINITY;
  return {
    accept(text) {
      if (!armed || now() - last < cooldownMs) return null;
      const hit = matchWake(text);
      if (!hit) return null;
      armed = false;
      last = now();
      return hit;
    },
    rearm() {
      armed = true;
    },
    /** A new listener starts clean: the loop itself keeps listeners apart. */
    reset() {
      armed = true;
      last = Number.NEGATIVE_INFINITY;
    },
  };
}

const gate = createWakeGate();
const SETTLE_MS = 1100; // a wake phrase with words after it waits this long for more before it is taken
const RESTART_MS = 300;
const MAX_RESTARTS = 8; // within RESTART_WINDOW_MS, then it gives up
const RESTART_WINDOW_MS = 10000;
const FATAL = { "not-allowed": "denied", "service-not-allowed": "denied" };

/**
 * Listen continuously. `mode` "wake" calls `onWake(rest)` once; "cancel" calls `onCancel()` once. Either way it
 * stops itself after the call. The browser ends a continuous session now and then: it is started again.
 * @param {{ mode: "wake" | "cancel", lang?: string, onWake?: (rest: string) => void, onCancel?: () => void,
 *   onError?: (code: "denied" | "failed") => void, onStart?: () => void, Recognition?: Function }} options
 * @returns {{ stop: () => void }}
 */
export function listen({
  mode,
  lang = "en-IN",
  onWake,
  onCancel,
  onError,
  onStart,
  onHeard,
  Recognition = recognitionCtor(),
}) {
  let done = false;
  let rec = null;
  let settle = null;
  let restart = null;
  const starts = [];
  if (mode === "wake") gate.reset();

  const quit = () => {
    done = true;
    clearTimeout(settle);
    clearTimeout(restart);
    try {
      rec?.abort();
    } catch {
      // Already stopped.
    }
  };
  const fire = (rest) => {
    if (done) return;
    quit();
    onWake?.(rest);
  };

  function begin() {
    if (done) return;
    const at = Date.now();
    starts.push(at);
    while (starts.length && at - starts[0] > RESTART_WINDOW_MS) starts.shift();
    if (starts.length > MAX_RESTARTS) {
      quit();
      onError?.("failed");
      return;
    }
    rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => onStart?.();
    rec.onresult = (event) => {
      if (done) return;
      let heard = "";
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        heard += `${event.results[i][0]?.transcript ?? ""} `;
        isFinal = event.results[i].isFinal;
      }
      heard = heard.trim();
      onHeard?.(heard);
      if (mode === "cancel") {
        if (isCancel(heard)) {
          quit();
          onCancel?.();
        }
        return;
      }
      const hit = gate.accept(heard) ?? (settle !== null ? matchWake(heard) : null);
      if (!hit) return;
      clearTimeout(settle);
      // Final: the person stopped, go now. Else wait a moment for the rest of the sentence.
      settle = setTimeout(() => fire(hit.rest), isFinal ? 0 : SETTLE_MS);
    };
    rec.onerror = (event) => {
      const fatal = FATAL[event.error];
      if (!fatal) return; // no-speech, aborted, network: the end event starts it again
      quit();
      onError?.(fatal);
    };
    rec.onend = () => {
      if (done || settle !== null) return;
      restart = setTimeout(begin, RESTART_MS);
    };
    try {
      rec.start();
    } catch {
      restart = setTimeout(begin, RESTART_MS);
    }
  }

  if (!Recognition) {
    onError?.("failed");
    return { stop() {} };
  }
  begin();
  return { stop: quit };
}
