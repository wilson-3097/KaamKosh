// The device's own voice (speechSynthesis). Everything is a safe no-op where the browser has none.

const LANG_TAGS = {
  hi: "hi-IN",
  en: "en-IN",
  kn: "kn-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  mr: "mr-IN",
  te: "te-IN",
};
const listeners = new Set();
let speakingNow = false;
let turn = 0;

function synth() {
  if (typeof window === "undefined") return null;
  return window.speechSynthesis && typeof window.SpeechSynthesisUtterance === "function"
    ? window.speechSynthesis
    : null;
}

function setSpeaking(next) {
  if (speakingNow === next) return;
  speakingNow = next;
  for (const listener of listeners) listener(next);
}

/** True when this browser can speak at all. */
export function canSpeak() {
  return synth() !== null;
}

/**
 * The voice for a language tag, `undefined` when the list is not loaded yet (the browser then
 * picks by the tag), or `null` when voices are listed and none speaks this language.
 */
function pickVoice(engine, tag) {
  let voices = [];
  try {
    voices = engine.getVoices() ?? [];
  } catch {
    voices = [];
  }
  if (voices.length === 0) return undefined;
  const norm = (lang) =>
    String(lang || "")
      .replace("_", "-")
      .toLowerCase();
  const want = tag.toLowerCase();
  const prefix = `${want.split("-")[0]}-`;
  return (
    voices.find((voice) => norm(voice.lang) === want) ??
    voices.find((voice) => norm(voice.lang).startsWith(prefix)) ??
    voices.find((voice) => norm(voice.lang) === prefix.slice(0, -1)) ??
    null
  );
}

/**
 * Say one line aloud, replacing anything being said.
 * @param {string} text
 * @param {"hi" | "en" | "hi-IN" | "en-IN"} lang
 * @returns {{ done: Promise<void>, stop: () => void }} `done` resolves when the line ends, is
 *   stopped, or could not be spoken. It never rejects.
 */
export function speak(text, lang) {
  const engine = synth();
  const line = String(text ?? "").trim();
  const quiet = { done: Promise.resolve(), stop() {} };
  if (!engine || !line) return quiet;

  const tag = LANG_TAGS[lang] ?? lang ?? "hi-IN";
  const voice = pickVoice(engine, tag);
  // Voices exist but none for this language: stay silent, the text is on screen.
  if (voice === null) return quiet;

  turn += 1;
  const mine = turn;
  try {
    // Only when something is being said: on iPhones a cancel right before speak can swallow the new line.
    if (engine.speaking || engine.pending) engine.cancel();
  } catch {
    // Nothing was being said.
  }

  const utterance = new window.SpeechSynthesisUtterance(line);
  utterance.lang = voice?.lang ? voice.lang.replace("_", "-") : tag;
  if (voice) utterance.voice = voice;

  const done = new Promise((resolve) => {
    const finish = () => {
      if (mine === turn) setSpeaking(false);
      resolve();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    let started = false;
    utterance.onstart = () => {
      started = true;
    };
    try {
      setSpeaking(true);
      // Chrome can leave its queue paused or wedged after a cancel: wake it, and if nothing began within 1.5 s
      // clear it and say the line once more.
      if (engine.paused) engine.resume();
      engine.speak(utterance);
      setTimeout(() => {
        if (started || mine !== turn || utterance.onend === null) return;
        try {
          engine.cancel();
          engine.resume();
          const again = new window.SpeechSynthesisUtterance(line);
          again.lang = utterance.lang;
          if (voice) again.voice = voice;
          again.onend = finish;
          again.onerror = finish;
          engine.speak(again);
        } catch {
          finish();
        }
      }, 1500);
    } catch {
      finish();
    }
  });

  return {
    done,
    stop() {
      if (mine === turn) stopSpeaking();
    },
  };
}

/**
 * Call inside a tap: iPhones speak only after the page spoke once from a tap, so the first reply, which comes after
 * the network, would be silent. A silent, empty line from the tap unlocks the voice for the rest of the visit.
 */
let primed = false;
export function primeSpeech() {
  const engine = synth();
  if (!engine || primed) return;
  primed = true;
  try {
    const u = new window.SpeechSynthesisUtterance(" ");
    u.volume = 0;
    engine.speak(u);
  } catch {
    // Nothing to unlock.
  }
}

/** Stop the voice now. */
export function stopSpeaking() {
  turn += 1;
  try {
    synth()?.cancel();
  } catch {
    // Nothing was being said.
  }
  setSpeaking(false);
}

/** True while a line is being said. */
export function isSpeaking() {
  return speakingNow;
}

/**
 * Hear about the voice starting and stopping.
 * @param {(speaking: boolean) => void} listener
 * @returns {() => void} call it to stop hearing
 */
export function onSpeakingChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
