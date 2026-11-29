// "I speak in": the language of the voice, a device setting separate from the screen language.
// Stored on the device (kk.speechLang). Sent as `lang` with every recording.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { LANG_NAMES, LANGS } from "@/i18n/index.jsx";
import { readStored, writeStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";

export const SPEECH_LANG_KEY = "kk.speechLang";
/** The five languages the server understands as `lang`, Hindi first. */
export const SPEECH_LANGS = LANGS;
export const DEFAULT_SPEECH_LANG = "hi";
/** Browser recognition tags. */
export const SPEECH_TAGS = { hi: "hi-IN", en: "en-IN", kn: "kn-IN", bn: "bn-IN", ta: "ta-IN" };
/** Speaking one of these gets an English reply (the server has no replies in them). */
export const ENGLISH_REPLY_LANGS = ["kn", "bn", "ta"];

const listeners = new Set();

/** The language chosen on this device, or null when nothing was chosen. */
export function storedSpeechLang() {
  const value = readStored(SPEECH_LANG_KEY);
  return SPEECH_LANGS.includes(value) ? value : null;
}

/** The speech language in force: the chosen one, else Hindi. */
export function readSpeechLang() {
  return storedSpeechLang() ?? DEFAULT_SPEECH_LANG;
}

export function writeSpeechLang(code) {
  if (!SPEECH_LANGS.includes(code)) return;
  writeStored(SPEECH_LANG_KEY, code);
  for (const listener of listeners) listener();
}

const subscribe = (listener) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

/**
 * The speech language of this device.
 * `{ speechLang, setSpeechLang(code), rows, visible }`: `rows` are the five choices as
 * `{ code, name }`, each named in its own script; `visible` is false when the server has no
 * speech to listen with (`mode.speech === "none"`): then the picker is not drawn.
 */
export function useSpeechLang() {
  const speechLang = useSyncExternalStore(subscribe, readSpeechLang, () => DEFAULT_SPEECH_LANG);
  const { me } = useSession();
  const setSpeechLang = useCallback((code) => writeSpeechLang(code), []);
  const rows = useMemo(() => SPEECH_LANGS.map((code) => ({ code, name: LANG_NAMES[code] })), []);
  return { speechLang, setSpeechLang, rows, visible: me?.mode?.speech !== "none" };
}

const SCRIPTS = [
  ["hi", /[ऀ-ॿ]/g],
  ["bn", /[ঀ-৿]/g],
  ["ta", /[஀-௿]/g],
  ["kn", /[ಀ-೿]/g],
];

/**
 * The language a sentence is written in, read from its letters: "hi", "bn", "ta", "kn", or null
 * for Latin letters (English or Hinglish) and for nothing.
 */
export function scriptOf(text) {
  let best = null;
  let most = 0;
  for (const [code, pattern] of SCRIPTS) {
    const count = String(text ?? "").match(pattern)?.length ?? 0;
    if (count > most) {
      best = code;
      most = count;
    }
  }
  return best;
}
