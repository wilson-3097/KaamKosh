// Hands-free: hear the wake phrase "Hey KaamKosh" and, while a read-back waits, a spoken "hata do" or "haan".
// The matching is pure (tested without a browser); `listen` wraps the browser's speech recognition.
//
// What the browser does to the phrase, measured in Chrome with a spoken "Hey KaamKosh": the Hindi model
// writes "है काम कास्ट", "एकम कोष" or "एक अंकुश"; the English-India model drops everything after the first
// word of a Hinglish sentence. So listening is always Hindi, and the phrase is matched by its sounds.
import { recognitionCtor } from "@/speech/capabilities.js";

// Each word becomes its consonants, in Devanagari and Latin alike: "काम कोश", "calm cash", "come cosh" and
// "kaam kosh" all come to kNkS (N is any nasal, S is s or sh). Vowels, "h" and "y" are dropped.
const table = (sounds) =>
  Object.fromEntries(
    Object.entries(sounds).flatMap(([sound, letters]) => [...letters].map((l) => [l, sound])),
  );
const DEVANAGARI = table({
  k: "कखगघ",
  N: "ङञणनमंँ",
  C: "चछ",
  j: "जझ",
  t: "टठडढतथदध",
  p: "पफ",
  b: "बभ",
  r: "र",
  l: "ल",
  v: "व",
  S: "शषस",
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
  /^(?:hey|hay|hi|hai|hello|hallo|he|eh|ey|ay|ae|a|e|ok|okay|oh|o|हे|हेय|है|हाय|हाई|ए|ऐ|अरे|ओके|ओ|ओह|हेलो|हैलो)$/iu;
const WORD = /[^\s,.!?;:।"“”()\-–—]+/gu;
const EDGE = /^[\s,.!?;:\-–—।]+/u;
const MAX_LEAD = 2; // the phrase starts within the first words: "um hey kaamkosh"
const CANCEL_WORDS = new Set(
  "hata hatao hataiye undo gandu nahi nahin nai cancel ruko galat रद्द अनडू गंडू हटा हटाओ हटाइए नहीं नही रुको गलत".split(
    " ",
  ),
);
// "ओके" is how the Hindi recogniser writes "ok" (see HEY).
const CONFIRM_WORDS = new Set(
  "haan han haa ha yes save theek thik sahi ok okay हाँ हां हा सेव ठीक सही जी ओके".split(" "),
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
    /** A new listener starts clean: the loop itself keeps listeners apart. */
    reset() {
      armed = true;
      last = Number.NEGATIVE_INFINITY;
    },
  };
}

const gate = createWakeGate();
const QUIET_MS = 2500; // after the phrase and some words, this much silence ends the sentence (people pause mid-sentence)
const WAKE_ONLY_MS = 1200; // after the phrase alone, a shorter wait before it answers
const RESTART_MS = 40; // a session that ended on its own starts again at once
const BACKOFF_MS = 1000; // after a network or microphone error the browser gets a moment
const START_TIMEOUT_MS = 5000; // no "start" event by then: the browser is stuck, begin again
const QUICK_MS = 600; // a session that ends sooner, having heard nothing, did not really listen
const MAX_QUICK = 6; // this many of them within QUICK_WINDOW_MS and hands-free gives up
const QUICK_WINDOW_MS = 10000;
const ALTERNATIVES = 5;
const FATAL = { "not-allowed": "denied", "service-not-allowed": "denied" };

// The last events, for finding out why it did not hear (read `window.__kkWake` in the console).
function trace(event, detail = null) {
  globalThis.__kkWake ??= [];
  globalThis.__kkWake.push([Date.now(), event, detail]);
  if (globalThis.__kkWake.length > 200) globalThis.__kkWake.shift();
}

/**
 * Listen, one spoken sentence at a time. `mode` "wake" calls `onWake(rest)` once; "cancel" (a read-back waits)
 * calls `onCancel()` for a spoken no or `onConfirm()` for a spoken yes, once. Either way it stops itself after the
 * call. The browser ends each sentence's session (and after a quiet stretch): the next one starts at once. Hindi
 * by default: it hears Hinglish whole, the English model does not.
 * @param {{ mode: "wake" | "cancel", lang?: string, onWake?: (rest: string) => void, onCancel?: () => void,
 *   onConfirm?: () => void, onError?: (code: "denied" | "failed") => void, onStart?: () => void,
 *   onHeard?: (text: string) => void, Recognition?: Function }} options
 * @returns {{ stop: () => void }}
 */
export function listen({
  mode,
  lang = "hi-IN",
  onWake,
  onCancel,
  onConfirm,
  onEdit,
  onError,
  onStart,
  onHeard,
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
  const quick = [];
  if (mode === "wake") gate.reset();

  const quit = () => {
    done = true;
    clearTimeout(settle);
    clearTimeout(restart);
    clearTimeout(stuck);
    try {
      rec?.abort();
    } catch {
      // Already stopped.
    }
  };
  const fire = (rest) => {
    if (done) return;
    trace("wake", rest);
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
    let count = 0;
    let failure = null;
    const current = () => !done && rec === mine;

    mine.onstart = () => {
      clearTimeout(stuck);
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
      onHeard?.(heard);
      if (isFinal) trace("heard", variants);
      if (mode === "cancel") {
        // A change ("nahi, 1600", "parts 300", "nahi barah sau") is a sentence of its own: it waits for the final
        // words and goes on as said. Otherwise a no in any of the recogniser's guesses wins over a yes, and both wait
        // for the final words, so "theek" cannot save before "nahi hai" is heard.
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
        wakeSession = mine;
        said = hit.rest;
      } else if (mine === wakeSession) {
        said = matchWake(variants)?.rest ?? wakeRest;
      } else {
        said = heard;
      }
      if (mine === wakeSession) wakeRest = said;
      latest = [carry, said].filter(Boolean).join(" ");
      // The browser ends a session at the first pause: keep listening, and take the sentence only after a quiet stretch.
      clearTimeout(settle);
      settle = setTimeout(() => fire(latest), latest ? QUIET_MS : WAKE_ONLY_MS);
    };
    mine.onerror = (event) => {
      if (!current()) return;
      failure = event.error;
      trace("error", failure);
      const fatal = FATAL[failure];
      if (!fatal) return; // no-speech, aborted, network: the end event starts it again
      quit();
      onError?.(fatal);
    };
    mine.onend = () => {
      clearTimeout(stuck);
      if (!current()) return;
      trace("end", { ms: Date.now() - opened, results: count });
      if (woke) {
        carry = latest; // more words may follow the pause
        restart = setTimeout(begin, RESTART_MS);
        return;
      }
      const now = Date.now();
      if (now - opened < QUICK_MS && !heardSomething) {
        quick.push(now);
        while (quick.length && now - quick[0] > QUICK_WINDOW_MS) quick.shift();
        if (quick.length > MAX_QUICK) {
          quit();
          onError?.("failed");
          return;
        }
      }
      restart = setTimeout(
        begin,
        failure === "network" || failure === "audio-capture" ? BACKOFF_MS : RESTART_MS,
      );
    };

    stuck = setTimeout(() => {
      if (!current()) return;
      trace("stuck");
      mine.onend = null;
      try {
        mine.abort();
      } catch {
        // Already stopped.
      }
      restart = setTimeout(begin, RESTART_MS);
    }, START_TIMEOUT_MS);
    try {
      mine.start();
    } catch {
      restart = setTimeout(begin, 250);
    }
  }

  if (!Recognition) {
    onError?.("failed");
    return { stop() {} };
  }
  begin();
  return { stop: quit };
}
