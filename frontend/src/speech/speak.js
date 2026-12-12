// The app's voice. First the server's (POST /api/tts, played on one audio element), set by setAudioSource; then the
// device's own (speechSynthesis), which is silent on some Macs. Everything is a safe no-op where neither exists.
import { resumeAudio } from "./earcon.ts";
import { spokenMoney } from "./spokenMoney.js";

const LANG_TAGS = { hi: "hi-IN", en: "en-IN", kn: "kn-IN", bn: "bn-IN", ta: "ta-IN" };
const listeners = new Set();
const audibleListeners = new Set();
let speakingNow = false;
let audibleNow = false; // real sound: the clip's "playing" or the utterance's start, until the line ends or fails
let current = null; // the line loading, playing or waiting for a gesture: { key, handle, waiting }
let turn = 0;
let keep = null; // the utterance being said, kept referenced until it ends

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

function setAudible(next) {
  if (audibleNow === next) return;
  audibleNow = next;
  for (const listener of audibleListeners) listener(next);
}

/** An Error that carries a `code` (not-allowed, auth, timeout, error, no-voice, no-start) for the caller. */
function coded(message, code) {
  return Object.assign(new Error(message), { code });
}

/** True when this browser can speak at all. */
export function canSpeak() {
  return audioSource !== null || synth() !== null;
}

// ---------------------------------------------------------------- the server's voice

let audioSource = null; // (text, lang, timeoutMs) => Promise<Blob>
const audioLines = new Map(); // "lang|text" -> Promise<Blob>, shared by a prefetch and the speak() that follows it
const AUDIO_LINES_MAX = 30;
const SERVER_WAIT_MS = 6000; // the wait for the server's audio before the device's voice says the line instead
const SERVER_MAX_CHARS = 400; // the server's limit
const AUDIO_MAX_MS = 40000; // a clip that never fires "ended" fails by then (its length plus 3 s when that is known)
const AUDIO_SLACK_MS = 3000;
let audioUnlocked = false; // a play() on the element has resolved
let player = null; // one element for the visit: an iPhone unlocks an element from a tap, not the page
let stopAudio = null; // ends the line playing now

/**
 * Where the server's voice comes from: `(text, lang, timeoutMs) => Promise<Blob>` (lang is en, hi, kn, bn or ta).
 * Null turns it off, so every line goes to the device's voice.
 */
export function setAudioSource(source) {
  audioSource = typeof source === "function" ? source : null;
  audioLines.clear();
}

function serverLang(lang) {
  const code = String(lang || "")
    .slice(0, 2)
    .toLowerCase();
  return Object.hasOwn(LANG_TAGS, code) ? code : null;
}

/** The line's audio, asked for once: a failed ask is forgotten, so the next speak() asks again. */
function audioFor(text, lang) {
  const key = `${lang}|${text}`;
  let line = audioLines.get(key);
  if (line) return line;
  line = Promise.resolve()
    .then(() => audioSource(text, lang, SERVER_WAIT_MS))
    .then((blob) => {
      if (!(typeof Blob !== "undefined" && blob instanceof Blob) || blob.size === 0)
        throw new Error("audio: empty");
      return blob;
    });
  line.catch(() => {
    if (audioLines.get(key) === line) audioLines.delete(key);
  });
  audioLines.set(key, line);
  if (audioLines.size > AUDIO_LINES_MAX) audioLines.delete(audioLines.keys().next().value);
  return line;
}

/** Ask for a line's audio now (the wake prompt), so saying it later starts at once. Never throws. */
export function prefetchSpeech(text, lang) {
  const code = serverLang(lang);
  const line = String(text ?? "").trim();
  if (audioSource && code && line && line.length <= SERVER_MAX_CHARS)
    audioFor(line, code).catch(() => {});
}

function within(promise, ms) {
  let timer = null;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(coded("audio: timeout", "fetch-timeout")), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

function audioElement() {
  if (!player && typeof window !== "undefined" && typeof window.Audio === "function")
    player = new window.Audio();
  return player;
}

/**
 * Play the audio on the one element. Resolves when it ends or is stopped; rejects with a `code`: not-allowed (no
 * tap yet), timeout (it never ended), error. `onPlaying` is called when the sound really starts.
 */
function playAudio(blob, onPlaying) {
  return new Promise((resolve, reject) => {
    const el = audioElement();
    if (!el) {
      reject(coded("audio: none", "error"));
      return;
    }
    const url = URL.createObjectURL(blob);
    let settled = false;
    let guard = null;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (stopAudio === finish) stopAudio = null;
      clearTimeout(guard);
      el.onended = null;
      el.onerror = null;
      el.onplaying = null;
      el.onloadedmetadata = null;
      try {
        el.pause();
      } catch {
        // Nothing was playing.
      }
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    const arm = (ms) => {
      clearTimeout(guard);
      guard = setTimeout(() => finish(coded("audio: timeout", "timeout")), ms);
    };
    const armByLength = () => {
      const seconds = el.duration;
      if (Number.isFinite(seconds) && seconds > 0)
        arm(Math.min(seconds * 1000 + AUDIO_SLACK_MS, AUDIO_MAX_MS));
    };
    stopAudio?.();
    stopAudio = finish;
    arm(AUDIO_MAX_MS);
    el.onloadedmetadata = armByLength;
    el.onplaying = () => {
      if (!settled) onPlaying?.();
    };
    el.onended = () => finish();
    el.onerror = () => finish(coded("audio: error", "error"));
    el.src = url;
    Promise.resolve()
      .then(() => el.play())
      .then(() => {
        audioUnlocked = true;
        if (!settled) armByLength();
      })
      .catch((error) => {
        if (error?.name === "NotAllowedError") audioUnlocked = false;
        finish(
          error?.name === "NotAllowedError"
            ? coded("speech: not-allowed", "not-allowed")
            : coded("audio: play", "error"),
        );
      });
  });
}

const CHUNK_MAX = 180; // Chrome cuts a long utterance off after ~15 s: say long text sentence by sentence
const VOICES_WAIT_MS = 1500; // getVoices() is empty until "voiceschanged", on the first call of a page
const VOICES_SETTLE_MS = 700;
const START_WAIT_MS = 2000; // an utterance that has not started by now was swallowed
const IDLE_WAIT_MS = 400; // after cancel(), Chrome swallows a speak() made before the engine is idle

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const norm = (lang) =>
  String(lang || "")
    .replace("_", "-")
    .toLowerCase();

function listVoices(engine) {
  try {
    return engine.getVoices() ?? [];
  } catch {
    return [];
  }
}

/**
 * The voice list, waiting for "voiceschanged" when the browser has not loaded it yet. Chrome lists its online voices
 * first and the installed ones ~0.6 s later, so it waits until the list has been still for VOICES_SETTLE_MS
 * (or VOICES_WAIT_MS in all). Gives [] when no voice ever came.
 */
async function loadVoices(engine) {
  const now = listVoices(engine);
  if (now.length > 0 || typeof engine.addEventListener !== "function") return now;
  await new Promise((resolve) => {
    let settle = null;
    const finish = () => {
      clearTimeout(settle);
      clearTimeout(limit);
      engine.removeEventListener("voiceschanged", changed);
      resolve();
    };
    const changed = () => {
      clearTimeout(settle);
      settle = setTimeout(finish, VOICES_SETTLE_MS);
    };
    const limit = setTimeout(finish, VOICES_WAIT_MS);
    engine.addEventListener("voiceschanged", changed);
  });
  return listVoices(engine);
}

/**
 * The best voice for a language tag: the same tag, then the same language, then (only with `anyVoice`) English
 * for India, any English, the browser's default, the first one. `null` when none fits; `undefined` for no list.
 */
export function pickVoice(voices, tag, anyVoice = false) {
  if (voices.length === 0) return undefined;
  const want = norm(tag);
  const base = want.split("-")[0];
  // An installed voice beats an online one: it starts at once and works offline.
  const best = (match) => {
    const list = voices.filter(match);
    return list.find((voice) => voice.localService) ?? list[0];
  };
  const found =
    best((voice) => norm(voice.lang) === want) ??
    best((voice) => norm(voice.lang).split("-")[0] === base);
  if (found || !anyVoice) return found ?? null;
  return (
    best((voice) => norm(voice.lang) === "en-in") ??
    best((voice) => norm(voice.lang).startsWith("en")) ??
    voices.find((voice) => voice.default) ??
    voices[0]
  );
}

/** Sentences, packed into pieces of at most `max` (CHUNK_MAX) characters (a longer sentence is cut at a space). */
export function chunkText(text, max = CHUNK_MAX) {
  const out = [];
  let piece = "";
  const push = (part) => {
    if (piece && piece.length + part.length + 1 > max) {
      out.push(piece);
      piece = "";
    }
    piece = piece ? `${piece} ${part}` : part;
  };
  for (const sentence of text.split(/(?<=[.!?।॥\n])\s+/)) {
    let rest = sentence.trim();
    while (rest.length > max) {
      const cut = rest.lastIndexOf(" ", max);
      push(rest.slice(0, cut > 0 ? cut : max));
      rest = rest.slice(cut > 0 ? cut : max).trim();
    }
    if (rest) push(rest);
  }
  if (piece) out.push(piece);
  return out;
}

/** Say one piece. Resolves when it ends; rejects when it never started or the browser refused it. */
function sayPiece(engine, piece, voice, tag, alive, onAudible) {
  return new Promise((resolve, reject) => {
    let began = false;
    let settled = false;
    let guard = null;
    const make = () => {
      const utterance = new window.SpeechSynthesisUtterance(piece);
      keep = utterance; // Chrome can garbage-collect a playing utterance and then never fire onend
      // The tag asked for (en-IN) stays when the voice is the same language under another region (an en-US voice)
      const own = voice?.lang ? voice.lang.replace("_", "-") : tag;
      utterance.lang = norm(own).split("-")[0] === norm(tag).split("-")[0] ? tag : own;
      if (voice) utterance.voice = voice;
      utterance.onstart = () => {
        began = true;
        onAudible?.();
      };
      utterance.onend = () => end();
      utterance.onerror = (event) => {
        const code = event?.error;
        // "interrupted" and "canceled" are our own stop; anything else is a refusal ("not-allowed": no tap yet).
        if (code === "interrupted" || code === "canceled" || !alive()) end();
        else fail(code || "error");
      };
      return utterance;
    };
    const end = () => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      resolve();
    };
    const fail = (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      console.warn(`[speak] could not play: ${code}`);
      const known = code === "not-allowed" || code === "no-start";
      reject(coded(`speech: ${code}`, known ? code : "error"));
    };
    const begin = async (attempt) => {
      try {
        engine.resume(); // Chrome can leave the queue paused
        engine.speak(make());
      } catch (error) {
        fail(error?.message || "speak");
        return;
      }
      guard = setTimeout(async () => {
        if (settled || began || !alive()) return;
        if (attempt === 1) {
          console.warn("[speak] nothing started, trying once more");
          await clearEngine(engine);
          if (!settled && alive()) begin(2);
        } else fail("no-start");
      }, START_WAIT_MS);
    };
    begin(1);
    // Chrome may never fire onend: once the expected time has passed and the engine is silent, the piece is over.
    const budget = 3000 + 100 * piece.length;
    const startedAt = Date.now();
    const watch = setInterval(() => {
      if (settled || !alive()) {
        clearInterval(watch);
        end();
        return;
      }
      if (!began || Date.now() - startedAt < budget) return;
      if (!engine.speaking || Date.now() - startedAt > 2 * budget) {
        clearInterval(watch);
        try {
          if (engine.speaking) engine.cancel();
        } catch {
          // Nothing was being said.
        }
        end();
      }
    }, 250);
  });
}

/** cancel() and wait until the engine is idle: Chrome swallows a speak() that follows a cancel() at once. */
async function clearEngine(engine) {
  try {
    engine.cancel();
    engine.resume();
  } catch {
    // Nothing was being said.
  }
  const until = Date.now() + IDLE_WAIT_MS;
  while ((engine.speaking || engine.pending) && Date.now() < until) await sleep(20);
  await sleep(30);
}

let tapWait = null; // the one line waiting for a gesture: { off }
const TAP_WAIT_MS = 60000;
// Touch counts pointerup (not pointerdown) as the activation; the click is a safety net.
const GESTURE_EVENTS = ["pointerup", "keydown", "click"];

/** The browser refused the line: say it at the next tap or key, if that comes within a minute. */
function sayAtNextTap(text, lang, options, key) {
  tapWait?.off();
  const at = Date.now();
  let expiry = null;
  const off = () => {
    clearTimeout(expiry);
    for (const name of GESTURE_EVENTS) document.removeEventListener(name, go, true);
    if (tapWait?.off === off) tapWait = null;
    if (current?.waiting) current = null;
  };
  const go = () => {
    off();
    if (Date.now() - at < TAP_WAIT_MS) begin(text, lang, options, key).done.catch(() => {});
  };
  for (const name of GESTURE_EVENTS) document.addEventListener(name, go, true);
  expiry = setTimeout(off, TAP_WAIT_MS);
  tapWait = { off };
}

/**
 * Say one line aloud, replacing anything being said. Long text is said sentence by sentence. The same line asked
 * for again while it is loading, playing or waiting for a gesture gets the same handle back.
 * @param {string} text
 * @param {"hi" | "en" | "kn" | "bn" | "ta" | string} lang a language code or tag
 * @param {{ anyVoice?: boolean, alt?: { text: string, lang: string }, serverWaitMs?: number }} [options] `alt`: what
 *   to say instead (its text and language) when no device voice speaks this one. `serverWaitMs`: how long to wait for
 *   the server's audio before the device's voice says it (6 s). `anyVoice`: when no voice speaks this language, use an installed
 *   one (English for India first) instead of staying silent (for a tap on a play button, where silence reads as broken).
 * @returns {{ done: Promise<{ status: "complete" | "stopped" | "skipped", voice?: "server" | "device" }>, stop: () => void }}
 *   `done` resolves with how it ended; it REJECTS with an Error whose `code` is not-allowed (no tap yet; the line is
 *   said at the next tap), auth (the server refused the session), timeout, error, no-voice or no-start.
 */
export function speak(text, lang, options = {}) {
  const line = String(text ?? "").trim();
  const key = `${lang}|${line}`;
  if (line && current?.key === key) {
    // A line waiting for a gesture is restarted when this call is itself made inside one.
    const gesture = typeof navigator !== "undefined" && navigator.userActivation?.isActive;
    if (!(current.waiting && gesture)) return current.handle;
  }
  return begin(line, lang, options, key);
}

function begin(original, lang, options, key) {
  const engine = synth();
  let line = original;
  const server = audioSource && serverLang(lang);
  if ((!engine && !server) || !line)
    return { done: Promise.resolve({ status: "skipped" }), stop() {} };
  const pieces =
    Array.from(line).length <= SERVER_MAX_CHARS ? [line] : chunkText(line, SERVER_MAX_CHARS);

  let tag = LANG_TAGS[lang] ?? lang ?? "hi-IN";
  turn += 1;
  tapWait?.off(); // a newer line replaces one that was waiting for a tap
  stopAudio?.(); // and one being played
  setAudible(false);
  const mine = turn;
  const alive = () => mine === turn;
  const stopped = { status: "stopped" };
  const entry = { key, handle: null, waiting: false };
  current = entry;
  let started = false; // sound came out of the server's clip
  const markAudible = () => {
    started = true;
    if (alive()) setAudible(true);
  };
  const done = (async () => {
    setSpeaking(true);
    try {
      if (server) {
        try {
          const blobs = pieces.map((piece) => audioFor(piece, server));
          for (const pending of blobs) {
            const blob = await within(pending, options.serverWaitMs ?? SERVER_WAIT_MS);
            if (!alive()) return stopped;
            try {
              if (engine?.speaking || engine?.pending) engine.cancel();
            } catch {
              // Nothing was being said.
            }
            await playAudio(blob, markAudible);
            if (!alive()) return stopped;
          }
          return { status: "complete", voice: "server" };
        } catch (error) {
          if (!alive()) return stopped;
          // A refused session: the device's voice would not help, and the person has to sign in again.
          if (error?.code === "no_session" || error?.status === 401)
            throw coded("speech: auth", "auth");
          // No tap yet: the device's voice is refused too, so the line waits for a tap (below).
          if (error?.code === "not-allowed" || error?.code === "timeout") throw error;
          // Part of the line was heard already: saying it again from the start would repeat it.
          if (started || !engine) {
            throw coded(
              error?.message || "audio: error",
              error?.code === "fetch-timeout" ? "timeout" : "error",
            );
          }
          console.warn(
            `[speak] server voice failed (${error?.message}): the device's voice says it`,
          );
        }
      }
      const busy = engine.speaking || engine.pending || engine.paused;
      const voices = await loadVoices(engine);
      if (!alive()) return stopped;
      let voice = pickVoice(voices, tag, false);
      if (voice === null && options.alt?.text) {
        line = String(options.alt.text).trim();
        tag = LANG_TAGS[options.alt.lang] ?? options.alt.lang ?? "hi-IN";
        voice = pickVoice(voices, tag, false);
      }
      if (voice === null) voice = pickVoice(voices, tag, options.anyVoice);
      // Voices exist but none for this language: nothing can say it (the text is on screen), unless asked for any voice.
      if (voice === null) {
        console.warn(`[speak] no voice for ${tag}: the line is on screen only`);
        throw coded(`speech: no-voice (${tag})`, "no-voice");
      }
      if (busy || engine.speaking || engine.pending || engine.paused) await clearEngine(engine);
      const device = () => {
        if (alive()) setAudible(true);
      };
      for (const piece of chunkText(spokenMoney(line, lang))) {
        if (!alive()) return stopped;
        await sayPiece(engine, piece, voice, tag, alive, device);
      }
      return alive() ? { status: "complete", voice: "device" } : stopped;
    } catch (error) {
      // Chrome refuses speech until the page has had a tap or a key (a reload, then a reply by voice alone).
      if (alive() && error?.code === "not-allowed") {
        entry.waiting = true;
        sayAtNextTap(original, lang, options, key);
      }
      throw error;
    } finally {
      if (keep && alive()) keep = null;
      if (alive()) {
        setSpeaking(false);
        setAudible(false);
      }
    }
  })();
  entry.handle = {
    done,
    stop() {
      if (alive()) stopSpeaking();
    },
  };
  const clear = () => {
    if (current === entry && !entry.waiting) current = null;
  };
  done.then(clear, clear);
  return entry.handle;
}

// An empty WAV: played from the tap, it unlocks the audio element for the server's voice.
const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/**
 * Call synchronously inside a tap or key, on every browser: plays a silent clip on the one audio element (so the
 * element is allowed to play the server's voice later) and wakes the shared AudioContext. Resolves to whether the
 * element really plays now (a play() that resolved); after a refusal the next call tries again.
 * @returns {Promise<boolean>}
 */
export function unlockAudio() {
  const wake = resumeAudio().catch(() => false);
  const el = audioElement();
  if (!el) return wake.then(() => audioUnlocked);
  // A line is playing on the element: leave it alone (its own play() records the result).
  if (stopAudio) return wake.then(() => audioUnlocked);
  let played;
  try {
    el.src = SILENT_WAV;
    played = Promise.resolve(el.play());
  } catch {
    return wake.then(() => audioUnlocked);
  }
  return played.then(
    () => {
      audioUnlocked = true;
      // Only reset the element if a line has not taken it over since.
      if (!stopAudio && el.src === SILENT_WAV) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch {
          // Nothing to reset.
        }
      }
      return true;
    },
    (error) => {
      // A line took the element over (AbortError) says nothing about the gesture; anything else is a refusal.
      if (error?.name !== "AbortError") audioUnlocked = false;
      return audioUnlocked;
    },
  );
}

/** True once a play() on the audio element has resolved (after unlockAudio() or a line). */
export function isAudioUnlocked() {
  return audioUnlocked;
}

let iosPrimed = false;

/**
 * Call inside a tap: unlocks the audio element (unlockAudio) and, on iPhones, which speak only after the page
 * spoke once from a tap, says a silent, empty line so the first reply, which comes after the network, is heard.
 * The empty utterance stays iOS-only because Chrome can leave its queue stuck on one.
 */
export function primeSpeech() {
  unlockAudio().catch(() => {});
  if (iosPrimed || !isIOS()) return;
  const engine = synth();
  if (!engine) return;
  iosPrimed = true;
  try {
    const u = new window.SpeechSynthesisUtterance(" ");
    u.volume = 0;
    engine.speak(u);
  } catch {
    // Nothing to unlock.
  }
}

function isIOS() {
  const nav = window.navigator;
  return (
    /iP(hone|ad|od)/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1)
  );
}

/** Stop the voice now. */
export function stopSpeaking() {
  turn += 1;
  tapWait?.off();
  current = null;
  stopAudio?.();
  try {
    synth()?.cancel();
  } catch {
    // Nothing was being said.
  }
  setSpeaking(false);
  setAudible(false);
}

/** True while a line is being prepared or said (from the call until it ends). */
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

/** True only while sound is really coming out: from the clip's "playing" or the utterance's start, until it ends or fails. */
export function isAudible() {
  return audibleNow;
}

/**
 * Hear about real sound starting and stopping (unlike onSpeakingChange, not true while a line is only loading).
 * @param {(audible: boolean) => void} listener
 * @returns {() => void} call it to stop hearing
 */
export function onAudibleChange(listener) {
  audibleListeners.add(listener);
  return () => audibleListeners.delete(listener);
}
