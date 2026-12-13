// Hands-free: hear the wake phrase "Hey KaamKosh" and, while a read-back waits, a spoken "hata do" or "haan".
// The matching is pure (tested without a browser); `listen` wraps the browser's speech recognition.
//
// What the browser does to the phrase, measured in Chrome with a spoken "Hey KaamKosh": the Hindi model
// writes "है काम कास्ट", "एकम कोष" or "एक अंकुश"; the English-India model drops everything after the first
// word of a Hinglish sentence. So recognition uses the screen language (the caller passes it), and the phrase is
// matched by its sounds, not by its spelling.
import { recognitionCtor } from "@/speech/capabilities.js";
import { serviceNotAllowedCode } from "@/speech/errors.js";
import { isStopCommand } from "@/speech/stopCommand.js";

// Each word becomes its consonants, in Devanagari and Latin alike: "काम कोश", "calm cash", "come cosh" and
// "kaam kosh" all come to kNkS (N is any nasal, S is s or sh). Vowels, "h" and "y" are dropped.
const table = (sounds) =>
  Object.fromEntries(
    Object.entries(sounds).flatMap(([sound, letters]) => [...letters].map((l) => [l, sound])),
  );
// Devanagari, then Bengali, Kannada and Tamil: the kn, bn and ta models write the phrase in their own script.
const DEVANAGARI = table({
  k: "कखगघকখগঘಕಖಗಘகক",
  N: "ङञणनमंँঙঞণনমংঁಙಞಣನಮಂஙஞணநனம",
  C: "चछছচಚಛ",
  j: "जझজঝಜಝஜ",
  t: "टठडढतथदधটঠডঢতথদধಟಠಡಢತಥದಧடத",
  p: "पफপফಪಫப",
  b: "बभবভಬಭ",
  r: "रರரற",
  l: "लলಲಳலளழ",
  v: "वವவ",
  S: "शषसশষসಶಷಸசஶஷஸ",
});
const LATIN = table({
  k: "cgkq",
  N: "nm",
  S: "s",
  t: "td",
  p: "pf",
  b: "b",
  v: "vw",
  j: "jz",
  r: "r",
  l: "l",
});

/** The consonants of a word: "कामकोश" → "kNkS", "calm" → "kN", "cost" → "kS". */
export function soundOf(word) {
  const w = String(word).normalize("NFD").toLowerCase();
  let out = "";
  const put = (c) => {
    if (out.at(-1) !== c) out += c;
  };
  for (let i = 0; i < w.length; i += 1) {
    const ch = w[i];
    const next = w[i + 1];
    if (DEVANAGARI[ch]) put(DEVANAGARI[ch]);
    else if (ch === "s" && next === "h") {
      put("S");
      i += 1;
    } else if (ch === "c" && next === "h") {
      put("C");
      i += 1;
    } else if (next === "h" && "kgtdpb".includes(ch)) {
      put(LATIN[ch]); // kh, gh, th, dh, ph, bh
      i += 1;
    } else if (ch === "l" && next === "m" && "aeiou".includes(w[i - 1] ?? "")) {
      // the silent l of "calm"
    } else if (ch === "x") {
      put("k");
      put("S");
    } else if (LATIN[ch]) put(LATIN[ch]);
  }
  return out.replace(/St$/, "S"); // "cast", "cost", "कास्ट" say kosh
}

// "KaamKosh" is kNkS. A recogniser may swallow the first k or add a t after the nasal ("ekant kosh").
const BRAND = /^k?Nt?kS$/;
// After a clear "hey", said as two words, "kaam kaushal" (काम कौशल) is the same call: a very common Hindi mishearing.
const BRAND_AFTER_HEY = /^k?Nt?kSl?$/;
// The "hey" before it, in the spellings a recogniser gives it. Only needed to tell the brand from a name.
const HEY =
  /^(?:hey|hay|hi|hai|hello|hallo|he|eh|ey|ay|ae|a|e|ok|okay|oh|o|हे|हेय|है|हाय|हाई|ए|ऐ|अरे|ओके|ओ|ओह|हेलो|हैलो|ಹೇ|ಹಲೋ|হে|হ্যালো|হেই|ஹே|ஹலோ)$/iu;
const WORD = /[^\s,.!?;:।"“”()\-–—]+/gu;
const EDGE = /^[\s,.!?;:\-–—।]+/u;
const MAX_LEAD = 2; // the phrase starts within the first words: "um hey kaamkosh"
const CANCEL_WORDS = new Set(
  "hata hatao hataiye undo gandu nahi nahin nai cancel ruko galat रद्द अनडू गंडू हटा हटाओ हटाइए नहीं नही रुको गलत ಬೇಡ ರದ್ದು ಇಲ್ಲ না বাতিল থামো ভুল இல்லை வேண்டாம் ரத்து".split(
    " ",
  ),
);
// "ओके" is how the Hindi recogniser writes "ok" (see HEY).
const CONFIRM_WORDS = new Set(
  "haan han haa ha yes save theek thik sahi ok okay हाँ हां हा सेव यस ठीक सही जी ओके ಹೌದು ಸರಿ ಸೇವ್ হ্যাঁ হাঁ ঠিক সেভ ஆம் சரி சேவ்".split(
    " ",
  ),
);

// "save mat karo", "don't save", "not ok": never a yes. They are not a cancel either, the countdown just goes on.
const NOT_WORDS = new Set("mat na no not dont don't don’t never मत ना न".split(" "));

function matchOne(heard) {
  const text = String(heard ?? "").replace(/ओ\s+के/gu, "ओके");
  const words = [...text.matchAll(WORD)].map((m) => ({
    said: m[0],
    end: m.index + m[0].length,
    sound: soundOf(m[0]),
  }));
  for (let at = 0; at <= MAX_LEAD && at < words.length; at += 1) {
    if (at > 0 && !HEY.test(words[at - 1].said)) continue;
    // The brand as one word or as two or three ("kaam kosh", "ek ankush", "एक अं कुश").
    for (let n = 1; n <= 3 && at + n <= words.length; n += 1) {
      const sound = words
        .slice(at, at + n)
        .map((w) => w.sound)
        .join("")
        .replace(/(.)\1+/g, "$1");
      if (!(at > 0 && n >= 2 ? BRAND_AFTER_HEY : BRAND).test(sound)) continue;
      // Without its first k it is a name (Ankush, Mukesh): only right after a "hey".
      if (at === 0 && !sound.startsWith("k")) continue;
      return {
        rest: text
          .slice(words[at + n - 1].end)
          .replace(EDGE, "")
          .trim(),
      };
    }
  }
  return null;
}

/**
 * The wake phrase in what was heard: `{ rest }` is whatever was said after it in the same breath ("" when
 * nothing), or null when the phrase was not said. Give one text, or the recogniser's alternatives in order.
 * @param {string | string[]} heard
 */
export function matchWake(heard) {
  for (const text of Array.isArray(heard) ? heard : [heard]) {
    const hit = matchOne(text);
    if (hit) return hit;
  }
  return null;
}

/** The words of a short answer, or none when it runs past four words: that is a sentence, not an answer. */
function shortWords(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .replace(/[.,!?;:।]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
  return words.length <= 4 ? words : [];
}

// Words that say an amount: a change, not a plain no ("nahi, barah sau").
const NUMBER_WORDS = /\d|\b(sau|hazaar|hazar|hajar|hundred|thousand|lakh)\b|सौ|हज़ार|हजार|लाख/iu;
const EDIT_WORDS = new Set(
  "parts part amount kharcha cost saamaan saman पार्ट्स अमाउंट खर्चा".split(" "),
);

/** A change said while a read-back waits: an amount, or a word that names what to change. */
export function isEdit(text) {
  const t = String(text ?? "");
  if (NUMBER_WORDS.test(t)) return true;
  return t
    .toLowerCase()
    .split(/[\s.,!?;:।]+/u)
    .some((w) => EDIT_WORDS.has(w));
}

/** A short spoken "hata do" / "undo" / "nahi": at most four words, one of them a cancel word. */
export function isCancel(text) {
  return shortWords(text).some((w) => CANCEL_WORDS.has(w));
}

/**
 * A short spoken "haan" / "save" / "theek hai": at most four words, one of them a confirm word. A cancel word in
 * the same breath wins: "nahi theek nahi hai" is a no.
 */
export function isConfirm(text) {
  const words = shortWords(text);
  return (
    words.some((w) => CONFIRM_WORDS.has(w)) &&
    !words.some((w) => CANCEL_WORDS.has(w) || NOT_WORDS.has(w))
  );
}

/**
 * Fires once per wake phrase: after a hit it ignores everything until `rearm()`, and even then waits out the
 * cooldown, so an echo or a repeated result cannot start two sentences.
 */
export function createWakeGate({ cooldownMs = 2500, now = () => Date.now() } = {}) {
  let armed = true;
  let last = Number.NEGATIVE_INFINITY;
  return {
    accept(heard) {
      if (!armed || now() - last < cooldownMs) return null;
      const hit = matchWake(heard);
      if (!hit) return null;
      armed = false;
      last = now();
      return hit;
    },
    rearm() {
      armed = true;
    },
    /** Back to the start, cooldown included (tests). A new listener only calls rearm(). */
    reset() {
      armed = true;
      last = Number.NEGATIVE_INFINITY;
    },
  };
}

const gate = createWakeGate();
const QUIET_MS = 2000; // after the phrase and some words, this much silence ends the sentence (as the recorder)
const WAKE_ONLY_MS = 1200; // after the phrase alone, a shorter wait before it answers
// A phone keeps hearing the sentence itself after the phrase alone: handing the mic to the recorder cost seconds
// there, and failed when the phone had not let go of it. Only this much silence falls back to the prompt.
const WAKE_ONLY_PHONE_MS = 5000;
const wakeOnlyMs = () =>
  globalThis.matchMedia?.("(pointer: coarse)")?.matches === true
    ? WAKE_ONLY_PHONE_MS
    : WAKE_ONLY_MS;
const RESTART_MS = 40; // a session that ended on its own starts again at once
const BACKOFF_MS = 1000; // after a network or microphone error the browser gets a moment
const START_TIMEOUT_MS = 5000; // no "start" event by then: the browser is stuck, begin again
const QUICK_MS = 600; // a session that ends sooner, having heard nothing, did not really listen
const MAX_QUICK = 6; // this many of them within QUICK_WINDOW_MS and hands-free gives up
const QUICK_WINDOW_MS = 10000;
const PERMISSION_WAIT_MS = 10000; // a mic prompt nobody answered by then is reported, not waited on
const MAX_ERRORS = 5; // this many non-fatal errors (network, audio-capture...) within ERROR_WINDOW_MS: give up
const ERROR_WINDOW_MS = 30000;
const STOPPED_MS = 400; // `stopped` resolves by then even if the browser never says it ended
const QUIET_ERRORS = new Set(["no-speech", "aborted"]); // normal in a quiet room, not failures
const ALTERNATIVES = 5;
const FATAL = { "not-allowed": () => "denied", "service-not-allowed": serviceNotAllowedCode };

const newStats = () => ({
  started: 0,
  matched: 0,
  wakeOnly: 0,
  withRest: 0,
  quickEnd: 0,
  stuck: 0,
  errors: {},
  autoStopped: 0,
});
let stats = newStats();

/** Counts only, no text: how often the wake listener started, matched, ended quickly, got stuck or gave up. */
export function wakeStats() {
  return { ...stats, errors: { ...stats.errors } };
}

/** Zero the counters and the wake cooldown (tests). */
export function resetWakeStats() {
  stats = newStats();
  gate.reset();
}

// The last events, for finding out why it did not hear (read `window.__kkWake` in the console).
// Heard text is kept in development builds only; a production build keeps event names and timings.
function trace(event, detail = null, timing = false) {
  globalThis.__kkWake ??= [];
  const keep = import.meta.env?.DEV || (timing && typeof detail === "object");
  globalThis.__kkWake.push([Date.now(), event, keep ? detail : null]);
  if (globalThis.__kkWake.length > 200) globalThis.__kkWake.shift();
}

/**
 * Listen, one spoken sentence at a time. `mode` "wake" calls `onWake(rest)` once; "cancel" (a read-back waits)
 * calls `onCancel()` for a spoken no or `onConfirm()` for a spoken yes, once. Either way it stops itself after the
 * call. The browser ends each sentence's session (and after a quiet stretch): the next one starts at once. Hindi
 * by default: it hears Hinglish whole, the English model does not.
 * A spoken stop phrase ("stop listening", "band karo", "bas"...) calls `onStop` (`onCancel` when there is no
 * `onStop`, in cancel mode), also right after the wake phrase; it is never reported as a sentence.
 * `onError(code, detail)`: "denied", "unsupported", "needs_permission" (a prompt nobody answered in 10 s) or
 * "failed" (detail: the browser's error code, or "quick_end"); reported once, then the listener has stopped.
 * `stopped` resolves when the recogniser has fully ended after stop() (or after 400 ms at the latest).
 * @param {{ mode: "wake" | "cancel", lang?: string, onWake?: (rest: string) => void, onCancel?: () => void,
 *   onStop?: () => void, onConfirm?: () => void,
 *   onError?: (code: "denied" | "unsupported" | "needs_permission" | "failed", detail?: string) => void,
 *   onStart?: () => void, onHeard?: (text: string) => void, onMatch?: () => void, guard?: (heard: string) => boolean, Recognition?: Function }} options
 * @returns {{ stop: () => void, stopped: Promise<void> }}
 */
export function listen({
  mode,
  lang = "hi-IN",
  onWake,
  onCancel,
  onStop,
  onConfirm,
  onEdit,
  onError,
  onStart,
  onHeard,
  onMatch,
  guard,
  Recognition = recognitionCtor(),
}) {
  let done = false;
  let rec = null;
  let settle = null;
  let restart = null;
  let stuck = null;
  let woke = false;
  let carry = ""; // what earlier sessions heard after the phrase
  let latest = "";
  let wakeSession = null;
  let wakeRest = "";
  let reported = false;
  const quick = [];
  const errorTimes = [];
  let endedNow = () => {};
  const stopped = new Promise((resolve) => {
    endedNow = resolve;
  });
  let stoppedTimer = null;
  const ended = () => {
    clearTimeout(stoppedTimer);
    endedNow();
  };
  if (mode === "wake") gate.rearm(); // the cooldown of the last wake phrase carries over to this listener

  const quit = () => {
    const wasDone = done;
    done = true;
    clearTimeout(settle);
    clearTimeout(restart);
    clearTimeout(stuck);
    if (!wasDone) {
      if (rec) stoppedTimer = setTimeout(endedNow, STOPPED_MS);
      else endedNow();
    }
    try {
      rec?.abort();
    } catch {
      // Already stopped.
    }
  };
  const giveUp = (code, detail) => {
    if (done || reported) return;
    reported = true;
    stats.autoStopped += 1;
    quit();
    onError?.(code, detail);
  };
  const stopCall = () => (onStop ?? onCancel)?.();
  const fire = (rest) => {
    if (done) return;
    if (isStopCommand(rest)) {
      trace("stop", rest);
      quit();
      stopCall();
      return;
    }
    trace("wake", rest);
    if (rest) stats.withRest += 1;
    else stats.wakeOnly += 1;
    quit();
    onWake?.(rest);
  };

  function begin() {
    if (done) return;
    const opened = Date.now();
    const mine = new Recognition();
    rec = mine;
    mine.lang = lang;
    mine.continuous = false; // one sentence at a time; Android repeats results in continuous mode
    mine.interimResults = true;
    mine.maxAlternatives = ALTERNATIVES;
    let heardSomething = false;
    let started = false;
    let count = 0;
    let failure = null;
    const current = () => !done && rec === mine;

    mine.onstart = () => {
      started = true;
      clearTimeout(stuck);
      stats.started += 1;
      trace("start", lang);
      onStart?.();
    };
    mine.onaudiostart = () => trace("audio");
    mine.onspeechstart = () => trace("speech");
    mine.onspeechend = () => trace("speech end");
    mine.onresult = (event) => {
      if (!current()) return;
      heardSomething = true;
      count += 1;
      const results = Array.from(event.results);
      const tops = results.map((r) => r[0]?.transcript ?? "");
      const heard = tops.join(" ").replace(/\s+/g, " ").trim();
      // The alternatives of the first result stand in for it; whatever follows is taken as heard.
      const tail = tops.slice(1).join(" ");
      const first = results[0] ? Array.from(results[0], (a) => a.transcript) : [];
      const variants = first.length ? first.map((a) => `${a} ${tail}`.trim()) : [heard];
      const isFinal = Boolean(results.at(-1)?.isFinal);
      // While the app itself is speaking the caller may refuse what was heard (its own voice): as if nothing was said.
      if (mode === "cancel" && guard && !guard(heard)) return;
      onHeard?.(heard);
      if (isFinal) trace("heard", variants);
      if (mode === "cancel") {
        // A spoken stop ends it at once, like a no: it waits for the final words too ("stop" may go on).
        if (isFinal && variants.some(isStopCommand)) {
          quit();
          stopCall();
          return;
        }
        // A change ("nahi, 1600", "parts 300", "nahi barah sau") is a sentence of its own: it waits for the final
        // words and goes on as said. Otherwise a no in any of the recogniser's guesses wins over a yes, and both wait
        // for the final words, so "theek" cannot save before "nahi hai" is heard.
        // Digits with no word are never a change: an English recogniser writes "nahi nahi 400 nahi 500" as "94500",
        // and a bare number would be added to the bill. Nothing is taken; the read-back and its buttons stand.
        // The caller may still have a recording of what was really said: it is told, and marks it as bare digits.
        if (!/\p{L}/u.test(heard)) {
          if (isFinal && /\d/u.test(heard)) {
            quit();
            onEdit?.(heard, { bare: true });
          }
          return;
        }
        if (isEdit(heard)) {
          if (isFinal) {
            quit();
            onEdit?.(heard);
          }
          return;
        }
        // The no waits for the final words too: "nahi" may go on into "nahi, 1600".
        if (isFinal && variants.some(isCancel)) {
          quit();
          onCancel?.();
        } else if (isFinal && variants.some(isConfirm)) {
          quit();
          onConfirm?.();
        }
        return;
      }
      let said;
      if (!woke) {
        const hit = gate.accept(variants);
        if (!hit) return;
        woke = true;
        onMatch?.(); // the phrase was heard: a cue at once, before the quiet wait
        stats.matched += 1;
        wakeSession = mine;
        said = hit.rest;
      } else if (mine === wakeSession) {
        said = matchWake(variants)?.rest ?? wakeRest;
      } else {
        said = heard;
      }
      if (mine === wakeSession) wakeRest = said;
      latest = [carry, said].filter(Boolean).join(" ");
      // "Hey KaamKosh, stop listening": a final stop phrase needs no more waiting.
      if (isFinal && isStopCommand(latest)) {
        fire(latest);
        return;
      }
      // The browser ends a session at the first pause: keep listening, and take the sentence only after a quiet stretch.
      clearTimeout(settle);
      settle = setTimeout(() => fire(latest), latest ? QUIET_MS : wakeOnlyMs());
    };
    mine.onerror = (event) => {
      if (!current()) return;
      failure = event.error;
      trace("error", failure);
      stats.errors[failure] = (stats.errors[failure] ?? 0) + 1;
      const fatal = FATAL[failure]?.();
      if (!fatal) {
        // no-speech and aborted are normal; the end event starts it again. Other errors are counted.
        if (!QUIET_ERRORS.has(failure)) {
          const at = Date.now();
          errorTimes.push(at);
          while (errorTimes.length && at - errorTimes[0] > ERROR_WINDOW_MS) errorTimes.shift();
          if (errorTimes.length >= MAX_ERRORS) giveUp("failed", String(failure));
        }
        return;
      }
      reported = true;
      stats.autoStopped += 1;
      quit();
      onError?.(fatal);
    };
    mine.onend = () => {
      started = true; // an end before its start event still means the session ran
      clearTimeout(stuck);
      if (done) {
        if (rec === mine) ended(); // the recogniser let go after stop()
        return;
      }
      if (!current()) return;
      trace("end", { ms: Date.now() - opened, results: count }, true);
      if (woke) {
        carry = latest; // more words may follow the pause
        restart = setTimeout(begin, RESTART_MS);
        return;
      }
      const now = Date.now();
      if (now - opened < QUICK_MS && !heardSomething) {
        stats.quickEnd += 1;
        quick.push(now);
        while (quick.length && now - quick[0] > QUICK_WINDOW_MS) quick.shift();
        if (quick.length > MAX_QUICK) {
          giveUp("failed", failure ?? "quick_end");
          return;
        }
      }
      restart = setTimeout(
        begin,
        failure === "network" || failure === "audio-capture" ? BACKOFF_MS : RESTART_MS,
      );
    };

    const checkStuck = async () => {
      if (!current()) return;
      // While the mic prompt is open (permission not granted yet) the browser is waiting for the person, not stuck.
      try {
        const asked = await navigator.permissions?.query({ name: "microphone" });
        if (!current() || started) return; // it began while the query was pending
        if (asked && asked.state !== "granted") {
          // The prompt is open: the browser waits for the person. Not for ever.
          if (Date.now() - opened >= PERMISSION_WAIT_MS) {
            giveUp(asked.state === "denied" ? "denied" : "needs_permission");
            return;
          }
          stuck = setTimeout(checkStuck, START_TIMEOUT_MS);
          return;
        }
      } catch {
        // The query is not supported: keep the old behaviour.
      }
      if (!current() || started) return;
      trace("stuck");
      stats.stuck += 1;
      mine.onend = null;
      try {
        mine.abort();
      } catch {
        // Already stopped.
      }
      restart = setTimeout(begin, RESTART_MS);
    };
    stuck = setTimeout(checkStuck, START_TIMEOUT_MS);
    try {
      mine.start();
    } catch {
      restart = setTimeout(begin, 250);
    }
  }

  if (!Recognition) {
    onError?.("failed");
    return { stop() {}, stopped: Promise.resolve() };
  }
  begin();
  return { stop: quit, stopped };
}
