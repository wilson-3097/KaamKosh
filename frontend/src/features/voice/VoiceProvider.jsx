import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { api } from "@/api";
import { GONE_KEYS, refresh } from "@/data/mutations.js";
import "@/features/voice/HandsFreeModal.css";
import HandsFreeModal from "@/features/voice/HandsFreeModal.tsx";
import { handsStatusKey } from "@/features/voice/handsWords.js";
import { holdMic, micHeld, onMicHold } from "@/features/voice/micHold.js";
import { replyId } from "@/features/voice/replyLook.js";
import { phoneSurface, surfaceKind } from "@/features/voice/surface.js";
import { undoShortcut } from "@/features/voice/undoKey.ts";
import { keyLang, lineLang, pickLine, translate, useLang } from "@/i18n/index.jsx";
import { isDeskNow, isWebNow } from "@/layouts/useIsWide.js";
import { newId } from "@/lib/ids.js";
import { readStored, writeStored } from "@/lib/storage.js";
import { clearUndo } from "@/lib/undoStack.ts";
import { useSession } from "@/session/index.jsx";
import {
  hasRecognition,
  micPermission,
  pickEngine,
  requestMicPermission,
  watchMicPermission,
} from "@/speech/capabilities.js";
import { CUE_MS, playCue } from "@/speech/earcon.ts";
import { liveTextAvailable, startLiveText } from "@/speech/liveText.js";
import { start as startRecognition } from "@/speech/recognition.js";
import { start as startRecorder } from "@/speech/recorder.js";
import {
  isAudible,
  isSpeaking,
  onAudibleChange,
  onSpeakingChange,
  prefetchSpeech,
  primeSpeech,
  speak,
  stopSpeaking,
  unlockAudio,
} from "@/speech/speak.js";
import { SPEECH_TAGS, useSpeechLang } from "@/speech/speechLang.js";
import { isStopCommand, stopWordCount } from "@/speech/stopCommand.js";
import { canRecordUnder, openUnder } from "@/speech/underClip.js";
import {
  changesData,
  initialVoiceState,
  inputModeOf,
  voiceReducer,
} from "@/speech/voiceReducer.js";
import { isCancel, isConfirm, listen as listenForWake, wakeStats } from "@/speech/wake.js";

export {
  changesData,
  initialVoiceState,
  inputModeOf,
  LEVEL_BARS,
  LISTEN_SECONDS,
  savedJobId,
  voiceReducer,
} from "@/speech/voiceReducer.js";

const ASKED_KEY = "kk.micAsked";
const HANDS_FREE_KEY = "kk.handsFree"; // off until the person switches it on; a saved `true` is that choice
const WAKE_AFTER_SPEECH_MS = 400; // the device's own voice must be gone before the wake listener opens
const WAKE_PROMPT_MAX_MS = 4500; // "Yes, go ahead" that has not ended by now is cut and the mic opens anyway
const WAKE_PROMPT_SERVER_MS = 3000; // its audio from the server, else the device's voice says it
// Chrome plays no sound (voice or tone) until the page has had a tap or key; a reload takes that away again.
const soundLockedNow = () =>
  typeof navigator !== "undefined" && navigator.userActivation?.hasBeenActive === false;
const GESTURES = ["pointerup", "keydown", "click"]; // events that give a page the right to play sound
const REPLY_CLEARS_MS = 10000; // an answered reply goes away by itself
const NOTE_CLEARS_MS = 6000; // the phone's small note (a save, a short message) goes sooner
const LISTENING_PHASES = ["idle", "reply", "held"]; // the wake listener may open only in these
const HEARD_CLEARS_MS = 6000; // what hands-free heard is shown this long
// The mic listens in the screen's language. An English screen listens in en-IN, so spoken English is written in
// English letters, not Devanagari. A Hinglish speaker picks the Hindi screen.
// A clip this small holds no sentence: the browser's own words are used instead.
const UNDER_MIN_BYTES = 3000;
const ENGLISH_NO = new Set(["sorry", "not", "no", "सॉरी", "नॉट", "नो"]);
const recognitionTag = (lang) => SPEECH_TAGS[lang] ?? SPEECH_TAGS.hi;
// The real API may listen (6 s), ask the model (4 s a try) and then answer an accounts question
// with a second call, so the wait is longer than any of those together.
const SAY_TIMEOUT_MS = 30000;
const BUSY_WAIT_MS = 1000;
const BUSY_TRIES = 10;
// The read-back: the clock ticks this often; the server saves a sentence nobody answered after 20 s.
// The server refuses a recording over this many bytes (MAX_AUDIO_BYTES of @/api).
const MAX_CLIP_BYTES = 800000;
const HOLD_TICK_MS = 200;
const HEARD_PAUSE_MS = 1500; // after the last word heard while a read-back waits
const HEARD_PAUSE_MAX_MS = 6000; // one read-back is never held longer than this by speech
const SERVER_SWEEP_MS = 20000;
const HOLD_BLOCKED_MAX_MS = 7000; // of that, a refused line ("Tap to hear") may use this much
const HOLD_VOICE_MAX_MS = 45000; // the countdown stands still for the read-back this long at most; past 15 s the server is asked to keep the draft (it sweeps at 20 s)
const HOLD_PAUSE_TOTAL_MS = SERVER_SWEEP_MS - 7000; // all the pauses of one read-back, leaving the 5 s countdown
const HOLD_TRIES = 4;
const HOLD_RETRY_MS = 1500;
const LEVEL_EVERY_MS = 70;
const STOP_QUIET_MS = 600; // a live partial that stays a stop phrase this long is a stop
const MIN_CLIP_MS = 400; // a recording shorter than this carried no sentence
const STOPPED_NOTE_MS = 2500;
const DISCLOSED_KEY = "kk.hfDisclosed"; // the first-use line about the browser's speech service was shown
const DISCLOSURE_MS = 15000; // and stays this long
const WAKE_START_MS = 6000; // a wake listener with no start event after this long is waiting for a permission, or stuck
const WAKE_RETRIES = 3; // a listener that ends in a failure is started again this many times, then the error stays
const WAKE_RETRY_MS = 1000;
const WAKE_HEALTHY_MS = 30000; // a listener that lived this long before failing starts the count again
const WAKE_STOP_WAIT_MS = 500; // the most the mic waits for the wake recogniser to end
const AUDIBLE_WAIT_MS = 1000; // the most the mic waits for the voice to be really gone
/** A turn is on its way: thinking, or a read-back being saved, cancelled or changed in place. */
const inFlight = (st) =>
  st.phase === "thinking" ||
  (st.phase === "held" && st.held != null && st.held.status !== "waiting");
const onPhone = () => globalThis.matchMedia?.("(pointer: coarse)")?.matches === true;
const FOLLOW_MAX = 2; // follow-up listens in a row after one thing the person did, then the buttons stay
const FOLLOW_SILENCE_MS = 6000; // no speech this long ends a follow-up listen, the screen as it was
// A refusal that is a question in disguise ("who is this job for?"): the mic opens for the answer.
const ASKS_AGAIN = new Set(["name_missing", "job_unclear", "no_open_job"]);
const FOLLOW_MISSES = new Set([
  "not_heard",
  "not_understood",
  "network",
  "no_amount",
  "two_amounts",
]); // replies after which the mic reopens by itself

const LOCAL_LINES = {
  network: "reply.network",
  not_heard: "voice.notHeard",
  slow_down: "voice.slowDown",
  too_large: "gap.tooLong",
  not_saved: "voice.notSaved",
};
// Only these may be sent again as the same action. A 429 (slow_down) is too, after a wait.
const RETRY_CODES = new Set(["network", "server_error", "in_progress"]);

/**
 * True for a failure that the same request would meet again: the server read it and said no
 * (400 bad_request, 403 not_allowed, 404 not_found). Not a 409 or a 429, which pass with time.
 */
export function isFinalFailure(error) {
  const code = error?.code;
  if (RETRY_CODES.has(code) || code === "slow_down") return false;
  if (code === "bad_request" || code === "not_found" || code === "not_allowed") return true;
  const status = error?.status;
  return (
    typeof status === "number" && status >= 400 && status < 500 && status !== 409 && status !== 429
  );
}

/**
 * The key and the numbers of the "wait" line: the minutes when the server said more than one
 * (it sends up to an hour), as the start screens do; else "a minute".
 */
export function slowDownWords(retryAfter) {
  const seconds = Number(retryAfter);
  if (seconds > 60) return { key: "voice.slowDownMinutes", vars: { n: Math.ceil(seconds / 60) } };
  if (seconds > 0) return { key: "gap.slowDownSeconds", vars: { n: Math.ceil(seconds) }, seconds };
  return { key: "voice.slowDown" };
}

const DEFAULT_ENGINES = {
  recognition: { start: startRecognition },
  recorder: { start: startRecorder },
  wake: { listen: listenForWake },
};
// The read-back's failure codes of speak() and the state each one shows.
const READBACK_STATE = { "not-allowed": "blocked", timeout: "timed_out" };
const READBACK_IDLE = { state: "idle", reason: null };
const reviewOf = (response) => {
  const review = response?.held?.review ?? response?.review ?? null;
  return review?.required === true;
};

const DEFAULT_CAPABILITIES = {
  pickEngine,
  micPermission,
  requestMicPermission,
  watchMicPermission,
  hasRecognition,
};
const DEFAULT_SPEECH = {
  speak,
  stopSpeaking,
  isSpeaking,
  onSpeakingChange,
  isAudible,
  onAudibleChange,
  unlockAudio,
  primeSpeech,
  prefetch: prefetchSpeech,
  cue: playCue,
};

/** The voice loop's context. Exported for the DEV previews and for tests that supply their own value. */
export const VoiceContext = createContext(null);

// DEV server only: ?voice=<name> draws a fixture state (./dev/PreviewVoice.jsx). Never in a build, never in the tests.
const NOTE = {
  position: "fixed",
  left: "50%",
  bottom: 24,
  transform: "translateX(-50%)",
  zIndex: 1000,
  padding: "8px 14px",
  borderRadius: 999,
  background: "#1f2a26",
  color: "#fff",
  fontSize: 13,
  pointerEvents: "none",
};
const PREVIEW = import.meta.env.DEV && import.meta.env.MODE !== "test";
// Lazy, so a build holds neither the preview nor the fixtures it draws from.
const PreviewVoice = PREVIEW ? lazy(() => import("./dev/PreviewVoice.jsx")) : null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Resolves when `promise` does (at once when it is none), never later than `ms`. */
function settled(promise, ms) {
  if (!promise?.then) return Promise.resolve();
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => {}),
    new Promise((resolve) => {
      timer = setTimeout(resolve, ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// Said to a screen reader only: the hands-free state changes.
const SR_ONLY = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

/**
 * Reject with a network-coded error when the call takes too long.
 * An answer that still comes after that goes to `onLate`.
 */
function withTimeout(promise, ms, onLate) {
  return new Promise((resolve, reject) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      reject({ code: "network", status: 0 });
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        if (late) onLate?.(value);
        else resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Run one client action. While the server says it is still working on it, ask again.
 * `onLate(response)` gets an answer that arrives after the wait was given up.
 */
async function callAction(action, onLate) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const call = action.kind === "undo" ? api.undo() : api.say(action.payload);
      return await withTimeout(call, SAY_TIMEOUT_MS, onLate);
    } catch (error) {
      if (error?.code !== "in_progress" || attempt >= BUSY_TRIES) throw error;
      await wait(BUSY_WAIT_MS);
    }
  }
}

/**
 * The voice loop: one state machine for speaking, typing, waiting and the reply.
 * `engines` ({ recognition: { start }, recorder: { start } }), `capabilities`
 * ({ pickEngine(mode), micPermission() }) and `speech` ({ speak, stopSpeaking, isSpeaking,
 * onSpeakingChange }) default to the real ones and can be replaced in tests.
 */
export function VoiceProvider({
  children,
  engines = DEFAULT_ENGINES,
  capabilities = DEFAULT_CAPABILITIES,
  speech = DEFAULT_SPEECH,
}) {
  const { me, setMode, logout } = useSession();
  const { lang } = useLang();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(voiceReducer, initialVoiceState);
  const [speaking, setSpeaking] = useState(() => speech.isSpeaking?.() ?? false);
  // Real sound is coming out (not just a line being fetched). A speech object without the audible signal falls back to `speaking`.
  const [audible, setAudible] = useState(() =>
    speech.isAudible ? speech.isAudible() : (speech.isSpeaking?.() ?? false),
  );
  // The read-back's own state, from the outcome of speak(): { state, reason }. `reason` is the failure code.
  const [rb, setRb] = useState(READBACK_IDLE);
  const speechLang = useSpeechLang();
  // Hands-free: the wake phrase starts a sentence, a spoken "hata do" cancels a read-back. On for everyone who
  // is signed in, until the person switches it off (that choice stays on this device).
  const [handsOn, setHandsOn] = useState(() => readStored(HANDS_FREE_KEY) === true);
  // "denied": the browser wants a tap to allow the mic; "blocked": it is blocked in the settings; "failed".
  const [handsError, setHandsError] = useState(null);
  const [wakeLive, setWakeLive] = useState(false); // the wake listener is really listening
  const [wakeHeard, setWakeHeard] = useState(""); // the last words the wake listener heard, shown small so a mishearing is seen
  const [dockCount, setDockCount] = useState(0);
  // The browser's own mic prompt is up (often only a small chip): the explainer says "tap Allow in your browser".
  const [micWaiting, setMicWaiting] = useState(false);
  // The signed-in shells (web and phone) that are on screen: hands-free listens on every screen, with or without a dock.
  const [shellCount, setShellCount] = useState(0);
  // The Ask box (or another recorder of its own) holds the microphone: the wake listener stands aside.
  const [micHeldNow, setMicHeldNow] = useState(micHeld);
  // Before the wake listener may open: "checking" (a page load with hands-free on), "probing" (the switch's tap asked
  // for the microphone), "needs" (the browser would still ask: a tap is needed), "ready".
  const [permGate, setPermGate] = useState(() =>
    readStored(HANDS_FREE_KEY) === true ? "checking" : "ready",
  );
  const [handsErrorDetail, setHandsErrorDetail] = useState(null); // the browser's error code behind a "failed"
  const [firstStart, setFirstStart] = useState(() => readStored(HANDS_FREE_KEY) === true); // Esc may cancel the first start only
  const [showDisclosure, setShowDisclosure] = useState(false); // the first-use line about the browser's speech service
  const [wakeKick, setWakeKick] = useState(0); // grows when the wake listener ended by itself and must listen again
  // A wake-word or tap turn is on: from "Hey KaamKosh", or from the mic really opening on a tap, until the turn ends. A held turn never sets it.
  const [handsTurnOn, setHandsTurnOn] = useState(false);
  const [turnVia, setTurnVia] = useState("tap"); // how the turn began: "tap" | "wake"
  const heardSoFar = useRef(""); // the same words, for the turn's heard line
  const [partial, setPartial] = useState(""); // the words of the sentence being heard, as they come
  // Where the words on screen come from while a recording runs: "live" (the server, over the socket), "preview" (the
  // browser's own recogniser, desktop only) or "off" (words appear after the server heard the clip).
  const [liveWords, setLiveWords] = useState("off");
  const [stopped, setStopped] = useState(false); // the short "Stopped. Nothing saved." note
  // A typed sentence that was not accepted: { text, seq }. The docks put it back in their box. Null once one is accepted.
  const [draft, setDraft] = useState(null);
  const draftSeq = useRef(0);
  const heldMemo = useRef(null); // the read-back last shown: { id, startedAt, review, response }, for a server that says it still waits
  const lastSay = useRef(null); // { clientId, transcript } of the last sentence the server answered
  const followCount = useRef(0); // follow-up listens since the person last tapped, typed or said the wake phrase
  const followPrev = useRef(null); // the screen a follow-up listen replaced, put back when nothing is said
  const micUsed = useRef(false); // a recording really opened on this page load (a browser that cannot report the permission)
  const [followKind, setFollowKind] = useState(null); // the follow-up listen on: "correct" | "answer" | "again"
  const followForced = useRef(false); // the wake listener heard a change but cannot be trusted with the words: record it
  const [followNudge, setFollowNudge] = useState(0); // a reason to look again at whether a follow-up listen is due
  const [editAsked, setEditAsked] = useState(false); // Edit on the read-back: stop its clock, open the mic for the change
  const turnSeen = useRef(false); // the turn has left idle at least once (idle also precedes the first listen)
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState !== "hidden",
  );

  const mode = me?.mode ?? null;
  const signedIn = me !== null && me !== undefined;
  const [recUnsupported, setRecUnsupported] = useState(false); // the browser has recognition but cannot run it
  const engineKind = useMemo(() => {
    const picked = capabilities.pickEngine(mode);
    return recUnsupported && picked === "recognition" ? null : picked;
  }, [capabilities, mode, recUnsupported]);
  const micAvailable = engineKind !== null;

  // The newest values, for callbacks that must stay the same between renders.
  const live = useRef({});
  live.current = {
    state,
    lang,
    engineKind,
    engines,
    capabilities,
    speech,
    setMode,
    logout,
    queryClient,
    speechLang: speechLang.speechLang,
    // hands-free is really on only where the browser can listen
    handsOn: handsOn && (capabilities.hasRecognition?.() ?? false),
  };

  const run = useRef(0); // grows with every new action; a late result of an old one is not shown
  const session = useRef(null); // the open engine: { handle, kind, started }
  const lastAction = useRef(null); // what Retry sends again
  const lastLevel = useRef(0);
  const docks = useRef(0); // how many VoiceDocks are on screen
  const dockTimer = useRef(null);
  const explainFor = useRef(null); // { onAllow, onType } of a caller that asked for the mic explainer
  const heldRef = useRef(null); // the read-back being waited on: { id, startedAt, busy }
  const shells = useRef(0);
  const prompting = useRef(false); // "Yes, go ahead" is being said after a wake: the mic opens when it ends
  const wakeAlive = useRef(false); // a wake listener is running (it is one-shot: any callback ends it)
  const wakeStartedAt = useRef(0);
  const wakeHandle = useRef(null); // the running wake listener, so a mic hold can stop it at once
  const failCount = useRef(0); // wake listeners in a row that ended in a failure
  const retryTimer = useRef(null);
  const probeSeq = useRef(0);
  // The wake listener is one-shot and arms again only when something asks: call this whenever one ended or a session closed.
  const rearm = useCallback(() => {
    if (!wakeAlive.current) setWakeKick((n) => n + 1);
  }, []);

  useEffect(() => speech.onSpeakingChange?.(setSpeaking), [speech]);
  useEffect(() => {
    setMicHeldNow(micHeld());
    return onMicHold((held) => {
      setMicHeldNow(held);
      // The Ask box starts its recogniser in this same tick: the wake listener lets go first, not after the next render.
      if (held) wakeHandle.current?.stop();
    });
  }, []);
  useEffect(() => (speech.onAudibleChange ?? speech.onSpeakingChange)?.(setAudible), [speech]);

  // Call inside a tap or key: lets the browser play the voice later (`prime`: the first tap of a mic or a switch).
  const unlock = useCallback((prime = false) => {
    const voice = live.current.speech;
    try {
      const out = prime && voice.primeSpeech ? voice.primeSpeech() : voice.unlockAudio?.();
      out?.catch?.(() => {});
    } catch {
      // Nothing to unlock.
    }
  }, []);

  // Any tap stops the voice, while sound is really coming out. A tap on a speech control (Play, Retry, Stop) acts by itself.
  useEffect(() => {
    if (!audible) return;
    const stop = (event) => {
      if (event.target?.closest?.("[data-speech-control]")) return;
      live.current.speech.stopSpeaking();
    };
    document.addEventListener("pointerdown", stop, true);
    return () => document.removeEventListener("pointerdown", stop, true);
  }, [audible]);

  /**
   * Say a line aloud, once per turn: the same line of the same `turn` is never said twice (a card that draws again, a
   * note and a reply with one text). `spokenIn`: the language the text is really in, English when the screen's had no text.
   */
  const spoken = useRef(new Set());
  const discarded = useRef(new Set()); // runs thrown away by cancel / dismiss: a read-back that still arrives is cancelled
  const readbackLine = useRef(null); // the args of the line the read-back state is about, for retry
  const voiceHeldMs = useRef(0); // how long the clock has stood still for the voice (this allowance)
  const pausedMs = useRef(0); // the same for the whole read-back: bounded so the server's sweep never comes first
  const readbackRun = useRef(0); // grows with every line; an outcome of an older one is ignored
  const blockedRun = useRef(-1); // the run whose line was refused: only that line is followed when sound turns on
  /** The line was dropped (closed, cancelled, a new turn): its outcome is forgotten with it. */
  const forgetReadback = useCallback(() => {
    readbackRun.current += 1;
    readbackLine.current = null;
    setRb(READBACK_IDLE);
  }, []);
  /** Start the line and follow its outcome in the read-back state. */
  const playLine = useCallback((args) => {
    const voice = live.current.speech;
    readbackLine.current = args;
    readbackRun.current += 1;
    const mine = readbackRun.current;
    const handle = voice.speak(...args);
    if (!handle?.done) {
      setRb(READBACK_IDLE);
      return;
    }
    setRb({ state: "preparing", reason: null });
    Promise.resolve(handle.done).then(
      (outcome) => {
        if (mine !== readbackRun.current) return;
        setRb(outcome?.status === "complete" ? { state: "complete", reason: null } : READBACK_IDLE);
      },
      (error) => {
        if (mine !== readbackRun.current) return;
        const code = error?.code ?? "error";
        // Only the reason code is logged, never the line.
        console.warn(`[readback] ${code}`);
        const state = READBACK_STATE[code] ?? "failed";
        if (state === "blocked") blockedRun.current = mine;
        setRb({ state, reason: code });
      },
    );
  }, []);
  const say = useCallback(
    (line, spokenIn, turn = run.current, alt) => {
      const { lang: now } = live.current;
      if (!line) return;
      const key = `${turn}|${line}`;
      if (spoken.current.has(key)) return;
      if (spoken.current.size > 50) spoken.current.clear();
      spoken.current.add(key);
      // `alt`: the same reply in another language, for a device with no voice for the first.
      playLine(alt ? [line, spokenIn ?? now, { alt }] : [line, spokenIn ?? now]);
    },
    [playLine],
  );
  /** The Play / Retry button: inside the tap, unlock the sound, then say the same line again (not held back by `spoken`). */
  const retryReadback = useCallback(() => {
    unlock();
    const args = readbackLine.current;
    if (args) {
      // The tapped Play gets its own allowance: the wait for the tap must not use up the playing time.
      // Bounded over the whole read-back: repeated taps never hold the clock past the server's sweep.
      const left = Math.max(0, HOLD_PAUSE_TOTAL_MS - pausedMs.current);
      voiceHeldMs.current = HOLD_VOICE_MAX_MS - Math.min(HOLD_VOICE_MAX_MS, left);
      playLine(args);
    }
  }, [unlock, playLine]);
  // The module said a refused line at a later tap by itself: follow that sound instead of showing "Tap to hear".
  const rbState = rb.state;
  useEffect(() => {
    if (!audible || rbState !== "blocked") return;
    if (blockedRun.current !== readbackRun.current) return;
    if (readbackLine.current) playLine(readbackLine.current);
  }, [audible, rbState, playLine]);

  /** A short tone ("wake" | "saved" | "error"): needs no voice. */
  const cue = useCallback((kind) => {
    live.current.speech.cue?.(kind);
  }, []);

  /**
   * Say a reply aloud. A sentence the person SPOKE is answered in the language they spoke (`reply_lang`); a typed
   * one, a tap or an undo is answered in the language of the screen. When the device has no voice for the first
   * language, the other one is said instead.
   */
  const lastSource = useRef(null);
  const sayReply = useCallback(
    (response, line, turn) => {
      const screen = live.current.lang;
      const spoke = ["voice", "device_speech"].includes(lastSource.current);
      const theirs = response?.reply_lang ?? null;
      const first = spoke && theirs ? theirs : screen;
      const other = first === screen ? theirs : screen;
      const alt =
        other && other !== first
          ? { text: pickLine(other, line), lang: lineLang(other, line) }
          : null;
      say(pickLine(first, line), lineLang(first, line), turn, alt?.text ? alt : undefined);
    },
    [say],
  );

  /** `retryAfter`: with "slow_down", the seconds the server said to wait. */
  const failWith = useCallback(
    (error, retryAfter = null) => {
      const words = error === "slow_down" ? slowDownWords(retryAfter) : { key: LOCAL_LINES[error] };
      dispatch({
        type: "fail",
        error,
        waitMinutes: words.seconds === undefined ? (words.vars?.n ?? null) : null,
        waitSeconds: words.seconds ?? null,
      });
      const { lang: now } = live.current;
      cue("error");
      say(translate(now, words.key, words.vars), keyLang(now, words.key));
    },
    [say, cue],
  );

  /** Forget the words of the turn being heard (a cancel, a close, a stop, the start of the next turn). */
  const clearWords = useCallback(() => {
    heardSoFar.current = "";
    setPartial("");
    setLiveWords("off");
  }, []);

  /** Put the read-back that the server still holds back on screen, with the time it says is left. */
  const restoreHeld = useCallback((memo, remainingMs) => {
    const base = memo.response.held;
    const total = Number.isFinite(remainingMs)
      ? Math.max(0, remainingMs)
      : (base.commit_after_ms ?? 5000);
    heldRef.current = {
      id: memo.id,
      startedAt: memo.startedAt,
      busy: false,
      review: memo.review,
      // a cancel the person asked for stays asked for
      ...(memo.wanted ? { wanted: memo.wanted } : {}),
    };
    dispatch({
      type: "hold",
      response: { ...memo.response, held: { ...base, commit_after_ms: total } },
      now: Date.now(),
    });
  }, []);

  /** What every response does, shown or not: the mode, fresh lists, and the voice. */
  const take = useCallback(
    (response, show, quiet = false) => {
      if (!response) return;
      const { setMode: applyMode, queryClient: client } = live.current;
      if (response.mode) applyMode(response.mode);
      if (response.control === "stop_listening") {
        // A stop that is no longer on show (another turn took its place) changes nothing.
        if (!show) return;
        // The mic that heard the stop is already closed; one that is still open is closed, never a newer turn's.
        const open = session.current;
        session.current = null;
        open?.handle?.cancel();
        setHandsTurnOn(false);
        clearWords();
        const memo = heldMemo.current;
        if (response.held_cancelled === true) {
          heldRef.current = null;
          heldMemo.current = null;
        }
        if (response.held_cancelled !== true && memo && response.held_pending?.id === memo.id) {
          // The server still waits for the answer to the read-back: its countdown goes on.
          restoreHeld(memo, response.held_pending.remaining_ms);
          return;
        }
        dispatch({ type: "cancel" });
        setStopped(true);
        return;
      }
      if (changesData(response)) {
        refresh(client);
      }
      if (!show) return;
      const pending = response.held_pending;
      if (!response.held && pending && heldMemo.current?.id === pending.id) {
        // Nothing was heard, or the words failed, while a read-back waits: the read-back and its clock stay.
        restoreHeld(heldMemo.current, pending.remaining_ms);
        return;
      }
      if (!response.held) heldMemo.current = null;
      // Read back, not saved yet: the countdown starts, and the line is spoken.
      if (response.held) {
        heldRef.current = {
          id: response.held.id,
          startedAt: Date.now(),
          busy: false,
          review: reviewOf(response),
        };
        heldMemo.current = { ...heldRef.current, response };
        dispatch({ type: "hold", response, now: Date.now() });
        // the read-back is what was understood, said once per turn (its id)
        if (!quiet)
          sayReply(response, response.held.line ?? response.reply, `held:${response.held.id}`);
        return;
      }
      dispatch({ type: "reply", response });
      // A save was read back before it was saved: the tone confirms it, the facts are not said again.
      if (response.card?.kind === "saved") cue("saved");
      else if (!quiet) sayReply(response, response.reply);
    },
    [sayReply, cue, clearWords, restoreHeld],
  );

  /** Save or cancel the read-back. Asks again on a failure that may pass; never waits for ever. */
  const runHeld = useCallback(
    async (which) => {
      const held = heldRef.current;
      if (!held || held.busy) return "none";
      held.busy = true;
      // What the person asked for: a cancel that failed on the network is still a cancel for every later path.
      held.wanted = which;
      if (heldMemo.current?.id === held.id) heldMemo.current.wanted = which;
      if (which === "cancel") live.current.speech.stopSpeaking();
      dispatch({ type: "holdBusy", status: which === "commit" ? "saving" : "cancelling" });
      let result = null;
      for (let attempt = 0; attempt < HOLD_TRIES; attempt += 1) {
        try {
          result = await (which === "commit" ? api.commitHeld(held.id) : api.cancelHeld(held.id));
          break;
        } catch (error) {
          if (heldRef.current !== held) {
            // The card was closed while a cancel was still being tried: the cancel is not given up on a network
            // failure, or the server's sweep would save the row.
            const again =
              which === "cancel" && !isFinalFailure(error) && error?.code !== "no_session";
            if (!again || attempt === HOLD_TRIES - 1) return "failed";
            await wait(HOLD_RETRY_MS);
            continue;
          }
          if (error?.code === "no_session") {
            heldRef.current = null;
            dispatch({ type: "cancel" });
            live.current.logout?.();
            return "failed";
          }
          if (isFinalFailure(error)) {
            heldRef.current = null;
            failWith("not_saved");
            return "failed";
          }
          if (attempt === HOLD_TRIES - 1) {
            // Kept for Retry: the same call is safe to send again.
            held.busy = false;
            lastAction.current = { kind: "held", which };
            failWith("network");
            return "failed";
          }
          await wait(HOLD_RETRY_MS);
        }
      }
      if (heldRef.current !== held) return "failed";
      heldRef.current = null;
      heldMemo.current = null;
      const late = Date.now() - held.startedAt >= SERVER_SWEEP_MS;
      const outcome = result?.outcome;
      // The read-back is over once the row is saved or cancelled: a refused ("blocked") line must not keep the card open.
      if (outcome === "saved" || outcome === "drifted" || outcome === "cancelled") forgetReadback();
      const response = result?.response ?? null;
      if (outcome === "saved" && response) {
        take(response, false);
        cue("saved");
        dispatch({ type: "reply", response, ending: late ? "no_answer" : null });
      } else if (outcome === "drifted" && response) {
        // The server saved it by itself while the clock waited (the read-back was being spoken): fetch the lists again.
        take(response, false);
        dispatch({ type: "reply", response, ending: "drifted" });
        cue("saved");
      } else if (outcome === "cancelled") {
        dispatch({ type: "reply", response, ending: "cancelled" });
      } else {
        // Unknown whether the server saved it: what is shown must not stay old.
        refresh(live.current.queryClient);
        dispatch({ type: "reply", response: null, ending: "gave_up" });
      }
      return outcome ?? "failed";
    },
    [take, failWith, cue, forgetReadback],
  );

  /** The reader closed the card without answering: the sentence is kept, as after the countdown. */
  const flushHeld = useCallback(() => {
    const held = heldRef.current;
    if (!held) return;
    heldRef.current = null;
    heldMemo.current = null;
    if (held.busy) return;
    // A sentence that asked for a check is never saved by closing the card; so is one the person asked to cancel.
    if (held.review || held.wanted === "cancel") {
      api.cancelHeld(held.id).catch(() => {});
      return;
    }
    api.commitHeld(held.id).then(
      (result) => {
        if (result?.outcome === "saved") {
          refresh(live.current.queryClient);
        }
      },
      () => {},
    );
  }, []);

  /** A typed sentence the server did not take: the docks put it back in their box. */
  const keepDraft = useCallback((action) => {
    draftSeq.current += 1;
    setDraft({ text: String(action.payload?.text ?? ""), seq: draftSeq.current });
  }, []);

  /** Runs one action; resolves { ok, error? }: ok is true once the server took it. */
  const perform = useCallback(
    async (action) => {
      run.current += 1;
      const mine = run.current;
      lastAction.current = action;
      forgetReadback();
      // A read-back for a run the person threw away is cancelled, or the server's sweep would save it unconfirmed.
      const dropIfDiscarded = (response) => {
        if (mine !== run.current && response?.held && discarded.current.has(mine))
          api.cancelHeld(response.held.id).catch(() => {});
      };
      try {
        // Too late to show, but the server did save it: the lists must still be fetched again.
        const response = await callAction(action, (late) => {
          // Never shown: a held answer that comes this late is cancelled, or the server's sweep would save it.
          if (late?.held) api.cancelHeld(late.held.id).catch(() => {});
          take(late, false);
        });
        dropIfDiscarded(response);
        // The last sentence the server answered, for a follow-up to it (prev_turn, prev_transcript).
        if (action.kind === "say" && mine === run.current) {
          lastSay.current = {
            clientId: action.payload?.client_id,
            transcript: String(response?.transcript ?? "").slice(0, 300),
          };
        }
        // An undo changes what a job page shows (its heard line, its totals): read them again, whatever the card says.
        if (action.kind === "undo") refresh(live.current.queryClient);
        // The server asked for the same thing again (retry: true): keep it for the Retry button.
        const again = response?.card?.kind === "error" && response.card.retry === true;
        const refused = response?.card?.kind === "error";
        if (mine === run.current && !again) lastAction.current = null;
        // An undo or a tapped choice repeats nothing aloud: the person asked for neither.
        take(
          response,
          mine === run.current,
          action.kind === "undo" || action.payload?.source === "choice",
        );
        if (action.draft) {
          // The typed sentence stays in the box until the request is accepted.
          if (refused) keepDraft(action);
          else setDraft(null);
        }
        return { ok: !refused };
      } catch (error) {
        if (action.draft) keepDraft(action);
        // The session is gone: sign out here too, instead of calling it a network failure.
        if (error?.code === "no_session") {
          if (mine === run.current) {
            lastAction.current = null;
            dispatch({ type: "cancel" });
          }
          live.current.logout?.();
          return { ok: false, error: "no_session" };
        }
        if (mine !== run.current) return { ok: false, error: error?.code ?? "network" };
        // The server refused it for a reason of its own: say that, not "no network".
        if (error?.code === "too_large") {
          // Sending the same thing again would be refused again.
          lastAction.current = null;
          failWith("too_large");
        } else if (error?.code === "slow_down") failWith("slow_down", error.retryAfter);
        else if (isFinalFailure(error)) {
          // The server read it and refused it: the same thing sent again gets the same answer, so
          // there is no Retry. The job it named may be gone: the lists are read again.
          lastAction.current = null;
          if (error.code === "not_found") {
            refresh(live.current.queryClient, GONE_KEYS);
          }
          failWith("not_saved");
        } else failWith("network");
        return { ok: false, error: error?.code ?? "network" };
      }
    },
    [take, failWith, keepDraft, forgetReadback],
  );

  /** `options.draft`: a typed sentence from a text box, kept there until the request is accepted. */
  const send = useCallback(
    (fields, heard, turnContext, options) => {
      // A turn keeps the job it started in, even if the person moves on while it runs.
      const context = turnContext ?? live.current.state.context;
      lastSource.current = fields.source;
      live.current.speech.stopSpeaking();
      // A new sentence while a read-back waits: the server saves the waiting one first.
      const waiting = heldRef.current !== null && !heldRef.current.busy ? heldRef.current : null;
      // One the person asked to cancel (and that cancel failed) is cancelled first, never left for the sweep to save.
      const cancelFirst = waiting?.wanted === "cancel" ? waiting : null;
      const sweeping = waiting !== null && cancelFirst === null;
      heldRef.current = null;
      dispatch({ type: "think", heard, inPlace: options?.inPlace === true });
      // A sentence, spoken or typed, is read back before it is saved (hold); a tap on a choice is deliberate.
      const spoken =
        fields.source === "voice" || fields.source === "device_speech" || fields.source === "typed";
      // One client_id per action: Retry sends this same payload again.
      const go = () =>
        perform({
          kind: "say",
          ...(options?.draft ? { draft: true } : {}),
          payload: {
            screen: context.screen,
            job_id: context.jobId,
            client_id: newId(),
            // the language the sentence was said in (the screen's), kept with the text for the heard line
            ...(fields.text !== undefined ? { lang: live.current.lang } : {}),
            ...(spoken ? { hold: true } : {}),
            ...fields,
          },
        });
      const started = cancelFirst
        ? api.cancelHeld(cancelFirst.id).then(
            (result) => {
              // It was saved after all (the sweep came first): the lists show it.
              if (result?.outcome === "saved" || result?.outcome === "drifted")
                refresh(live.current.queryClient);
              return go();
            },
            (error) => {
              // The cancel did not go through: the new sentence would make the server save the old one. Nothing is sent.
              if (options?.draft) keepDraft({ payload: { text: fields.text } });
              if (error?.code === "no_session") {
                dispatch({ type: "cancel" });
                live.current.logout?.();
                return { ok: false, error: "no_session" };
              }
              if (isFinalFailure(error)) failWith("not_saved");
              else {
                heldRef.current = cancelFirst;
                lastAction.current = { kind: "held", which: "cancel" };
                failWith("network");
              }
              return { ok: false, error: error?.code ?? "network" };
            },
          )
        : go();
      return started.then((outcome) => {
        if (sweeping) refresh(live.current.queryClient);
        return outcome;
      });
    },
    [perform, keepDraft, failWith],
  );

  const blockMic = useCallback(() => {
    session.current = null;
    dispatch({ type: "blocked" });
    rearm();
  }, [rearm]);

  /** A turn that was a stop command: nothing is kept or sent, a short note says so. */
  const noteStopped = useCallback(() => {
    // A read-back that waits is cancelled, as the server does for a stop it hears itself.
    const waiting = heldRef.current;
    heldRef.current = null;
    heldMemo.current = null;
    if (waiting && !waiting.busy) api.cancelHeld(waiting.id).catch(() => {});
    setHandsTurnOn(false);
    clearWords();
    dispatch({ type: "cancel" });
    setStopped(true);
    rearm();
  }, [clearWords, rearm]);

  /**
   * `forceKind`: normally uses the server-backed recorder when Sarvam speech is enabled. Hands-free must not
   * force the browser recognizer: its text is only a visual peek and is not the authoritative STT result.
   * `options.lang`: the recognition language to use instead of the screen's.
   * While a recording runs, the words on screen come from the live socket (one audio source owns the turn); when it is
   * off, from the browser's recogniser on a desktop only; a phone shows "Recording" until the server has heard.
   */
  const open = useCallback(
    (forceKind, options) => {
      const { engineKind, engines: all, speech: voice } = live.current;
      const kind = typeof forceKind === "string" ? forceKind : engineKind;
      if (session.current || !kind || !all[kind]) return;
      voice.stopSpeaking();
      run.current += 1;
      const mine = run.current;
      const current = { handle: null, kind, started: false, context: live.current.state.context };
      session.current = current;
      clearWords();

      const showPartial = (text) => {
        if (session.current !== current) return;
        heardSoFar.current = text;
        setPartial(text);
      };

      // The live words (socket) and the preview (browser recogniser) beside a recording.
      let liveHandle = null;
      let liveEnded = false;
      let peek = null;
      let stopTimer = null;
      const endLive = (how) => {
        clearTimeout(stopTimer);
        if (!liveHandle || liveEnded) return;
        liveEnded = true;
        try {
          if (how === "stop") liveHandle.stop()?.catch?.(() => {});
          else liveHandle.cancel();
        } catch {
          // Live words are only a view: nothing here may break the recording.
        }
      };
      const endPeek = () => {
        try {
          peek?.cancel();
        } catch {
          // already closed
        }
      };
      const startPeek = () => {
        if (peek || kind !== "recorder" || !all.recognition) return;
        if (!isDeskNow() || !live.current.capabilities.hasRecognition?.()) return;
        try {
          // Display only: it never ends by itself, and listens in a Hindi-capable tag (the spoken language).
          peek = all.recognition.start({
            lang: recognitionTag(live.current.speechLang),
            display: true,
            continuous: true,
            onPartial: showPartial,
          });
          peek.result?.catch?.(() => {});
          setLiveWords("preview");
        } catch {
          peek = null;
        }
      };
      // A stop phrase said into the live words: the turn is thrown away, nothing is uploaded.
      const discard = () => {
        if (session.current !== current) return;
        session.current = null;
        run.current += 1;
        lastAction.current = null;
        current.handle?.cancel();
        noteStopped();
      };
      const onLiveText = (text) => {
        if (session.current !== current || liveEnded) return;
        showPartial(text);
        clearTimeout(stopTimer);
        // One word ("bas", "ruko", "stop") also opens ordinary sentences, and a final only means a 0.4 s pause: it
        // is never thrown away here (the recording's end uploads it and the server decides). Two words or more
        // count once they stay alone for a while, partial or final; any newer text clears the timer above.
        if (stopWordCount(text) >= 2) stopTimer = setTimeout(discard, STOP_QUIET_MS);
      };
      const onLiveState = (next) => {
        if (session.current !== current || liveEnded || !liveHandle) return;
        if (next === "live") setLiveWords("live");
        else if (next === "off") {
          // The socket failed: the recording goes on; a desktop falls back to the preview.
          liveEnded = true;
          setLiveWords("off");
          startPeek();
        }
      };
      const startLive = (stream) => {
        if (session.current !== current) return;
        let started = null;
        try {
          started = startLiveText({
            stream,
            lang: live.current.speechLang ?? null,
            onText: onLiveText,
            onState: onLiveState,
          });
        } catch {
          started = null;
        }
        if (started) liveHandle = started;
        else startPeek();
      };

      const follow = options?.follow ?? null;
      setFollowKind(follow);
      // What this follow-up answers: the unclear turn's id (its client_id) and its words, sent along so the server
      // reads the two sentences together.
      const prevSay = follow ? lastSay.current : null;
      const prevTurn = prevSay?.clientId
        ? {
            prev_turn: prevSay.clientId,
            ...(prevSay.transcript ? { prev_transcript: prevSay.transcript } : {}),
          }
        : {};
      // Nothing was said in a follow-up listen: no error card, the screen it replaced comes back as it was.
      const missed = () => {
        if (!follow) {
          failWith("not_heard");
          return;
        }
        followCount.current = FOLLOW_MAX;
        const prev = followPrev.current;
        const memo = heldMemo.current;
        if (prev?.held && heldRef.current && memo) {
          // The same read-back, the same time left (never more than the server's sweep allows).
          const sweep = SERVER_SWEEP_MS - (Date.now() - memo.startedAt) - 1000;
          restoreHeld(memo, Math.max(0, Math.min(prev.held.msLeft, sweep)));
        } else if (prev?.response) dispatch({ type: "reply", response: prev.response });
        else if (prev?.localError)
          dispatch({
            type: "fail",
            error: prev.localError,
            waitMinutes: prev.waitMinutes,
            waitSeconds: prev.waitSeconds,
          });
        else dispatch({ type: "cancel" });
      };
      const inner = all[kind].start({
        ...(follow ? { notHeardMs: FOLLOW_SILENCE_MS } : {}),
        // The browser's own recognition needs a language: the screen's. A recording is sent without one and the
        // server hears whichever language was spoken.
        // An answer or a change after a read-back on an English screen is Hinglish ("nahi, 500"): heard in Hindi.
        lang:
          options?.lang ??
          (follow && live.current.lang === "en" ? "hi-IN" : recognitionTag(live.current.lang)),
        onStart: () => {
          if (session.current !== current) return;
          current.started = true;
          micUsed.current = true;
          // A tap turn is drawn by the HandsFreeModal like a wake turn, from the moment the mic is really open.
          if (options?.tap) {
            turnSeen.current = false;
            setTurnVia(options.via ?? "tap");
            setHandsTurnOn(true);
          }
          if (follow) navigator.vibrate?.(60); // the mic is open: felt as well as heard
          setPartial("");
          heardSoFar.current = "";
          dispatch({ type: "listen" });
          // The preview starts here, only when live words are not possible; else the stream decides (onStream).
          if (kind === "recorder" && !liveTextAvailable()) startPeek();
        },
        onStream: (stream) => startLive(stream),
        onPartial: showPartial,
        onLevel: (value) => {
          if (session.current !== current) return;
          const at = Date.now();
          if (at - lastLevel.current < LEVEL_EVERY_MS) return;
          lastLevel.current = at;
          dispatch({ type: "level", value });
        },
      });
      // The engine's own handle is kept as it is; this one also closes the live words and the preview.
      const handle = {
        result: inner.result,
        stop: () => {
          const out = inner.stop();
          // In parallel with the upload: never waited for.
          endLive("stop");
          return out;
        },
        cancel: () => {
          endLive("cancel");
          endPeek();
          return inner.cancel();
        },
      };
      current.handle = handle;
      const finish = (how) => {
        endLive(how);
        endPeek();
        // Not the label of a newer turn that is already live.
        if (session.current === null || session.current === current) setLiveWords("off");
        rearm(); // the session is closed: a wake listener that ended meanwhile may start again
      };

      handle.result.then(
        (result) => {
          if (session.current !== current || mine !== run.current) {
            // Another action took the turn's place: this one still lets go of its own session.
            if (session.current === current) session.current = null;
            finish("cancel");
            return;
          }
          session.current = null;
          finish("stop");
          if (kind === "recorder") {
            // A stop phrase of two words or more heard live (or in the preview) is not a sentence: nothing is uploaded.
            // A single word is uploaded: the server answers a lone stop itself and saves nothing.
            if (stopWordCount(heardSoFar.current) >= 2) {
              noteStopped();
              return;
            }
            // No speech in the clip: nothing to send.
            if (
              result.heard === false ||
              (typeof result.durationMs === "number" && result.durationMs < MIN_CLIP_MS)
            ) {
              missed();
              return;
            }
            // A clip over the server's limit would only be refused: say so here.
            if (result.blob?.size > MAX_CLIP_BYTES) {
              failWith("too_large");
              return;
            }
            const audio =
              typeof File === "function"
                ? new File([result.blob], result.filename, { type: result.type })
                : result.blob;
            send(
              { source: "voice", audio, ...prevTurn },
              heardSoFar.current || null,
              current.context,
            );
            return;
          }
          const text = String(result?.text ?? "").trim();
          if (text && isStopCommand(text)) noteStopped();
          else if (text)
            send({ source: "device_speech", text, ...prevTurn }, text, current.context);
          else missed();
        },
        (error) => {
          if (session.current !== current || mine !== run.current) {
            if (session.current === current) session.current = null;
            finish("cancel");
            return;
          }
          session.current = null;
          finish("cancel");
          const code = error?.code;
          if (code === "cancelled") dispatch({ type: "cancel" });
          // No speech service here: the text box takes over, and the mic is not called blocked.
          else if (code === "unsupported") {
            setRecUnsupported(true);
            dispatch({ type: "cancel" });
          }
          // Only a real refusal blocks the mic; any other failure can be tried again.
          else if (code === "denied") blockMic();
          else if (code === "network") {
            lastAction.current = null;
            failWith("network");
          } else missed();
        },
      );
    },
    [send, failWith, blockMic, clearWords, noteStopped, rearm, restoreHeld],
  );

  const startListening = useCallback(async () => {
    explainFor.current = null;
    followCount.current = 0;
    unlock(true); // still inside the tap: unlocks the voice (on iPhones too)
    const { state: now, engineKind: kind, capabilities: caps } = live.current;
    if (!kind || session.current) return;
    if (now.phase === "listening" || inFlight(now)) return;
    setHandsTurnOn(false);
    const permission = await caps.micPermission();
    if (session.current) return;
    if (permission === "denied") {
      blockMic();
      return;
    }
    if (permission !== "granted" && !readStored(ASKED_KEY)) {
      live.current.speech.stopSpeaking();
      dispatch({ type: "permission" });
      return;
    }
    // Asked before but the browser will ask again: show the waiting screen until the mic opens (listen replaces it).
    if (permission === "prompt") {
      dispatch({ type: "permission" });
      setMicWaiting(true);
    }
    open(undefined, { tap: true });
  }, [open, blockMic, unlock]);

  /**
   * The mic explainer for a caller that records by itself (Ask): shown on first use only. Allow
   * returns to `onAllow` instead of starting the voice loop's own recording; Type instead to `onType`.
   */
  const explainMic = useCallback(({ onAllow, onType } = {}) => {
    if (readStored(ASKED_KEY)) {
      onAllow?.();
      return;
    }
    live.current.speech.stopSpeaking();
    explainFor.current = { onAllow, onType };
    dispatch({ type: "permission" });
  }, []);

  const allowMic = useCallback(() => {
    unlock();
    writeStored(ASKED_KEY, true);
    const caller = explainFor.current;
    explainFor.current = null;
    if (caller) {
      dispatch({ type: "cancel" });
      caller.onAllow?.();
      return;
    }
    setMicWaiting(true);
    open(undefined, { tap: true });
  }, [open, unlock]);
  // The waiting flag ends with the explainer.
  useEffect(() => {
    if (state.phase !== "permission") setMicWaiting(false);
  }, [state.phase]);

  // True while the explainer was asked for by a caller that has its own text box (the Ask page).
  const canTypeInstead = useCallback(() => Boolean(explainFor.current?.onType), []);

  // `openTyping: false` (the web dialog) leaves the phone's typing flag alone when no caller is pending.
  const typeInstead = useCallback((opts) => {
    const caller = explainFor.current;
    explainFor.current = null;
    dispatch({ type: "cancel" });
    if (caller) caller.onType?.();
    else if (opts?.openTyping !== false) dispatch({ type: "typing", open: true });
  }, []);

  /** The turn in flight is thrown away: its run number is remembered, then a new one begins. */
  const discard = useCallback(() => {
    if (discarded.current.size > 50) discarded.current.clear();
    discarded.current.add(run.current);
    run.current += 1;
  }, []);

  const cancel = useCallback(() => {
    explainFor.current = null;
    setHandsTurnOn(false);
    const current = session.current;
    session.current = null;
    discard();
    lastAction.current = null;
    current?.handle?.cancel();
    live.current.speech.stopSpeaking();
    forgetReadback();
    // A mic turn that was opened over a waiting read-back is thrown away: the read-back comes back with a fresh
    // countdown, it is not saved by this close. A read-back that is itself on show is closed as before.
    const memo = heldMemo.current;
    const waiting = heldRef.current;
    if (
      live.current.state.phase !== "held" &&
      waiting &&
      !waiting.busy &&
      waiting.wanted !== "cancel" &&
      memo?.id === waiting.id
    ) {
      clearWords();
      restoreHeld(memo, undefined);
      rearm();
      return;
    }
    flushHeld();
    clearWords();
    dispatch({ type: "cancel" });
    rearm();
  }, [flushHeld, clearWords, rearm, discard, forgetReadback, restoreHeld]);

  const stopListening = useCallback(() => {
    const current = session.current;
    if (!current) return;
    // Stopped before the browser opened the mic: nothing was said.
    if (!current.started) {
      cancel();
      return;
    }
    dispatch({ type: "think", heard: null });
    current.handle.stop();
  }, [cancel]);

  /** Lets go of an open mic (the turn is thrown away) before an action that takes its place. */
  const closeOpenMic = useCallback(() => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    current.handle?.cancel();
    clearWords();
    rearm();
  }, [clearWords, rearm]);

  /** Resolves { ok, error? }: ok once the server took the sentence (a text box clears itself then, not before). */
  const submitText = useCallback(
    (raw) => {
      const text = String(raw ?? "").trim();
      if (!text || inFlight(live.current.state))
        return Promise.resolve({ ok: false, skipped: true });
      unlock();
      followCount.current = 0;
      setHandsTurnOn(false);
      closeOpenMic();
      return send({ source: "typed", text }, text, undefined, { draft: true });
    },
    [send, unlock, closeOpenMic],
  );

  const choose = useCallback(
    (choice) => {
      if (!choice || inFlight(live.current.state)) return;
      unlock();
      followCount.current = 0;
      setHandsTurnOn(false);
      // A choice while the mic is open ends that turn first, or the mic button and the wake listener stay dead.
      closeOpenMic();
      send(
        {
          source: "choice",
          text: choice.text,
          job_id: choice.job_id ?? null,
          create: choice.create,
        },
        undefined,
      );
    },
    [send, unlock, closeOpenMic],
  );

  const undo = useCallback(() => {
    if (inFlight(live.current.state)) return;
    followCount.current = 0;
    setHandsTurnOn(false);
    closeOpenMic();
    live.current.speech.stopSpeaking();
    dispatch({ type: "think", heard: null });
    perform({ kind: "undo" });
  }, [perform, closeOpenMic]);

  const retry = useCallback(() => {
    unlock();
    const action = lastAction.current;
    if (action?.kind === "held") {
      lastAction.current = null;
      dispatch({ type: "think" });
      runHeld(action.which);
      return;
    }
    if (!action) {
      // Nothing was kept (the device could not hear): listen again.
      dispatch({ type: "dismiss" });
      startListening();
      return;
    }
    live.current.speech.stopSpeaking();
    dispatch({ type: "think" });
    perform(action);
  }, [perform, startListening, runHeld, unlock]);

  const present = useCallback(
    (response, { show = true, quiet = true } = {}) => {
      // Nobody is looking any more (the surface was closed): only refresh the data.
      if (!show) {
        take(response, false);
        return;
      }
      if (!response) return;
      // The mic may still be open beside the web pop-up: close it, as dismiss() does.
      const current = session.current;
      session.current = null;
      current?.handle?.cancel();
      // A held answer still on its way is cancelled, and a waiting read-back is handled as on dismiss.
      discard();
      flushHeld();
      lastAction.current = null;
      if (quiet) {
        live.current.speech.stopSpeaking();
        forgetReadback();
      }
      take(response, true, quiet);
    },
    [take, forgetReadback, discard, flushHeld],
  );

  const dismiss = useCallback(() => {
    explainFor.current = null;
    const current = session.current;
    session.current = null;
    discard();
    lastAction.current = null;
    current?.handle?.cancel();
    live.current.speech.stopSpeaking();
    forgetReadback();
    flushHeld();
    clearWords();
    dispatch({ type: "dismiss" });
    rearm();
  }, [flushHeld, clearWords, rearm, discard, forgetReadback]);

  /**
   * A VoiceDock is on screen; call the returned function when it leaves. When the last one is
   * gone (a page without a dock), the loop ends: the mic closes and nothing is shown later.
   */
  const attachDock = useCallback(() => {
    docks.current += 1;
    setDockCount(docks.current);
    clearTimeout(dockTimer.current);
    return () => {
      docks.current -= 1;
      setDockCount(docks.current);
      clearTimeout(dockTimer.current);
      // One tick later, so going from one page with a dock to another changes nothing.
      dockTimer.current = setTimeout(() => {
        if (docks.current > 0 || live.current.state.phase === "idle") return;
        dismiss();
      }, 0);
    };
  }, [dismiss]);

  /**
   * A signed-in shell is on screen; call the returned function when it leaves. Unlike a dock it does not end the loop
   * when it goes: it only keeps hands-free listening on screens that have no dock.
   */
  const attachShell = useCallback(() => {
    shells.current += 1;
    setShellCount(shells.current);
    return () => {
      shells.current -= 1;
      setShellCount(shells.current);
    };
  }, []);

  const setContext = useCallback((next) => {
    dispatch({ type: "context", screen: next?.screen, jobId: next?.jobId ?? null });
  }, []);
  const openTyping = useCallback(() => dispatch({ type: "typing", open: true }), []);
  const closeTyping = useCallback(() => dispatch({ type: "typing", open: false }), []);
  const openDetail = useCallback(() => dispatch({ type: "detail" }), []);
  const stopVoice = useCallback(() => {
    live.current.speech.stopSpeaking();
    forgetReadback();
  }, [forgetReadback]);

  // The countdown: one tick a second, and a hard stop at 0.
  const listening = state.phase === "listening";
  useEffect(() => {
    if (!listening) return;
    const timer = setInterval(() => dispatch({ type: "tick" }), 1000);
    return () => clearInterval(timer);
  }, [listening]);
  useEffect(() => {
    if (listening && state.secondsLeft === 0) stopListening();
  }, [listening, state.secondsLeft, stopListening]);

  // The read-back's clock: a tick every 200 ms, and the save when it runs out. With hands-free on it stands still
  // while the read-back is spoken, so the person has the whole countdown to say "haan", "nahi" or a change.
  const holdPaused = useRef(false);
  const holdBlocked = useRef(false);
  // The heard-text editor is open: the countdown stands still until it closes.
  const editingHeard = useRef(false);
  // A spoken yes, no or change that has begun: the countdown waits for its last word, for HEARD_PAUSE_MAX_MS at most.
  const heardUntil = useRef(0);
  const heardSince = useRef(0);
  const editId = useRef(null); // the read-back Edit was pressed on
  const heldId = state.held?.id;
  const heldStatus = state.held?.status;
  const heldMsLeft = state.held?.msLeft;
  // A sentence the server wants checked is never saved by the clock: the person taps Save (or says yes).
  const reviewRequired = state.held?.review?.required === true;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new read-back starts its voice allowance again
  useEffect(() => {
    voiceHeldMs.current = 0;
    pausedMs.current = 0;
    heardUntil.current = 0;
    heardSince.current = 0;
    setEditAsked(false);
  }, [heldId]);
  useEffect(() => {
    if (!heldId || heldStatus !== "waiting" || reviewRequired) return;
    const timer = setInterval(() => {
      // Stands still while the read-back is prepared or spoken, for 12 s at most.
      // Time waiting for a tap on a refused line counts against 7 s of the 12 s, so playing keeps its share.
      const budget = holdBlocked.current ? HOLD_BLOCKED_MAX_MS : HOLD_VOICE_MAX_MS;
      const voicePause = holdPaused.current && voiceHeldMs.current < budget;
      if (voicePause) {
        voiceHeldMs.current += HOLD_TICK_MS;
        pausedMs.current += HOLD_TICK_MS;
        // A long read-back: keep the server's sweep from saving it before the countdown has even started.
        if (voiceHeldMs.current % 15000 < HOLD_TICK_MS && voiceHeldMs.current >= 15000)
          Promise.resolve(api.pauseHeld?.(heldId)).catch(() => {});
      }
      dispatch({
        type: "holdTick",
        now: Date.now(),
        paused: editingHeard.current || voicePause || heardUntil.current > Date.now(),
      });
    }, HOLD_TICK_MS);
    return () => clearInterval(timer);
  }, [heldId, heldStatus, reviewRequired]);
  useEffect(() => {
    if (heldId && heldStatus === "waiting" && heldMsLeft === 0 && !reviewRequired)
      runHeld("commit");
  }, [heldId, heldStatus, heldMsLeft, reviewRequired, runHeld]);
  const saveHeld = useCallback(() => runHeld("commit"), [runHeld]);
  const cancelHeld = useCallback(() => runHeld("cancel"), [runHeld]);
  const setHeardEditing = useCallback((on) => {
    editingHeard.current = on;
  }, []);
  /** Edit on the read-back, by voice only: the clock stands still and the mic opens for the change (a follow-up listen). */
  const editByVoice = useCallback(() => {
    editId.current = heldRef.current?.id ?? null;
    editingHeard.current = true;
    live.current.speech.stopSpeaking();
    forgetReadback(); // the line stops mattering: the person is about to speak
    followCount.current = 0;
    followForced.current = true;
    setEditAsked(true);
    setFollowNudge((n) => n + 1);
  }, [forgetReadback]);
  // While the person edits by voice (Edit pressed, the mic open for the change) the server's own sweep must not save the
  // original: ask it to keep the draft now and every 15 s until the correction goes or the read-back ends.
  const editing = editAsked || (state.phase === "listening" && followKind === "correct");
  useEffect(() => {
    const id = editId.current;
    if (!editing || !id) return;
    const keep = () => {
      Promise.resolve(api.pauseHeld?.(id)).catch(() => {});
    };
    keep();
    const timer = setInterval(keep, 15000);
    return () => clearInterval(timer);
  }, [editing]);
  /** A corrected sentence: a read-back still waiting is cancelled first (not saved twice), then this one is sent. */
  const resendHeard = useCallback(
    async (raw) => {
      const text = String(raw ?? "").trim();
      if (!text) return;
      const turnContext = live.current.state.context;
      if (heldRef.current) {
        // Only a real cancel lets the corrected sentence go: a save (or a failure) leaves the old one as it is.
        const outcome = await runHeld("cancel");
        if (outcome !== "cancelled") return;
      }
      editingHeard.current = false;
      followCount.current = 0;
      send({ source: "typed", text }, text, turnContext);
    },
    [runHeld, send],
  );

  // ---- Hands-free ----
  const handsAvailable = !recUnsupported && (capabilities.hasRecognition?.() ?? false);
  const screens = dockCount + shellCount; // docks and signed-in shells: any of them lets hands-free listen
  const handsActive =
    handsOn &&
    handsAvailable &&
    signedIn &&
    screens > 0 &&
    pageVisible &&
    !state.micBlocked &&
    handsError === null &&
    permGate === "ready" &&
    !micHeldNow;
  const heldWaiting = state.phase === "held" && state.held?.status === "waiting";
  // The read-back being fetched or spoken holds the clock, in every mode (a tap turn too). So does one the browser
  // refused to play ("Tap to hear"): the person gets the same bounded time to tap Play before the save.
  const readbackBusy = rbState === "preparing" || audible;
  holdPaused.current = heldWaiting && (readbackBusy || rbState === "blocked");
  holdBlocked.current = rbState === "blocked" && !readbackBusy;
  // While a read-back waits the listener hears a spoken "hata do" or "haan"; at rest it hears the wake phrase.
  // With hands-free off too, a spoken read-back is listened under: "haan", "nahi" or a change needs no tap. Only after
  // a spoken turn (the mic is already allowed; a typed turn must never raise a permission prompt).
  const overReadback =
    heldWaiting &&
    !handsActive &&
    handsAvailable &&
    signedIn &&
    pageVisible &&
    !state.micBlocked &&
    !micHeldNow &&
    lastSource.current !== "typed" &&
    lastSource.current !== "choice";
  const handsMode = !handsActive
    ? overReadback
      ? "cancel"
      : null
    : heldWaiting
      ? "cancel"
      : state.phase === "idle" || state.phase === "reply"
        ? "wake"
        : null;

  // The wake phrase is never listened for under the app's own voice. A read-back is: a spoken yes, no or change may
  // come over it (the guard below keeps the app from answering itself).
  const wakeBlocked = audible && handsMode !== "cancel";

  // The one truthful state: "listening" only once the browser's listener has really started.
  const handsState =
    !handsOn || !handsAvailable
      ? "off"
      : handsError === "blocked" || state.micBlocked || handsError === "failed"
        ? "error"
        : handsError === "denied" || permGate === "needs"
          ? "needs_permission"
          : !pageVisible || !signedIn || screens === 0
            ? "hidden"
            : audible
              ? "speaking"
              : micHeldNow ||
                  (handsTurnOn && !wakeLive) ||
                  !LISTENING_PHASES.includes(state.phase) ||
                  (state.phase === "held" && !heldWaiting)
                ? "busy"
                : wakeLive
                  ? "listening"
                  : "starting";

  // No tap yet on this page load: nothing can sound, so a hands-free user is asked for one tap. Any tap or key unlocks it
  // (speak.js then says the line that was refused, earcon.ts wakes its audio).
  const [soundLocked, setSoundLocked] = useState(soundLockedNow);
  const soundLockedRef = useRef(soundLocked);
  soundLockedRef.current = soundLocked;
  useEffect(() => {
    if (!soundLocked) return;
    // pointerup, not pointerdown: a touch counts as a tap for the browser only when it ends
    const tapped = () => {
      unlock();
      setSoundLocked(false);
    };
    for (const name of GESTURES) document.addEventListener(name, tapped, true);
    return () => {
      for (const name of GESTURES) document.removeEventListener(name, tapped, true);
    };
  }, [soundLocked, unlock]);

  /**
   * Ask for the microphone from a tap (the browser shows its prompt only for a tap), and let the wake listener wait
   * until the answer is in. Already granted answers at once; a dismissed prompt is a retryable "denied", not a block.
   */
  const probe = useCallback(() => {
    const caps = live.current.capabilities;
    probeSeq.current += 1;
    const mine = probeSeq.current;
    if (!caps.requestMicPermission) {
      setPermGate("ready");
      return;
    }
    setPermGate("probing");
    let asked;
    try {
      asked = caps.requestMicPermission();
    } catch {
      asked = "unknown";
    }
    Promise.resolve(asked).then(
      (permission) => {
        if (mine !== probeSeq.current) return;
        if (permission === "denied") setHandsError("blocked");
        else if (permission === "dismissed") setHandsError("denied");
        else if (permission === "granted") setHandsError(null);
        setPermGate("ready");
      },
      () => {
        if (mine === probeSeq.current) setPermGate("ready");
      },
    );
  }, []);

  // Off is the default, so only on is stored. Switching on (or tapping to allow) tries again.
  const setHandsFree = useCallback(
    (on) => {
      // Inside the switch's click: unlock the voice now, the replies come after the network.
      if (on) unlock(true);
      writeStored(HANDS_FREE_KEY, on ? true : null);
      failCount.current = 0;
      clearTimeout(retryTimer.current);
      setHandsErrorDetail(null);
      if (!on) {
        setHandsTurnOn(false);
        probeSeq.current += 1; // an answer still on its way is no longer wanted
        setPermGate("ready");
        setFirstStart(false);
        setShowDisclosure(false);
      }
      // Switching off keeps "blocked", or the switch would be enabled again while the mic is still blocked.
      setHandsError((was) => (!on && was === "blocked" ? was : null));
      setHandsOn(on);
      if (on) {
        setFirstStart(true); // Esc may cancel this very first start, and only this one
        if (readStored(DISCLOSED_KEY) !== true) {
          writeStored(DISCLOSED_KEY, true);
          setShowDisclosure(true);
        }
        // Request from the switch's click gesture. Starting SpeechRecognition later in an effect
        // makes Chrome show its prompt out of band and leaves the UI stuck at “Starting…”.
        probe();
      }
    },
    [unlock, probe],
  );

  /** The Retry of an error, or the tap that allows the microphone: inside the tap, start over. */
  const retryHandsFree = useCallback(() => {
    unlock(true);
    failCount.current = 0;
    clearTimeout(retryTimer.current);
    setHandsErrorDetail(null);
    setHandsError(null);
    setRecUnsupported(false);
    if (state.micBlocked) dispatch({ type: "unblocked" });
    probe();
    setWakeKick((n) => n + 1);
  }, [unlock, probe, state.micBlocked]);

  // Esc cancels the very first start after switching on ("Starting..."). Never a reply being spoken, the wake prompt or
  // the gap between two listeners: those are the app working, and Esc there only closes what is on screen.
  const hfStarting =
    handsOn && firstStart && handsMode === "wake" && !wakeLive && !audible && !prompting.current;
  useEffect(() => {
    if (!hfStarting) return;
    const onKey = (e) => e.key === "Escape" && setHandsFree(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hfStarting, setHandsFree]);

  // The note about the browser's speech service goes away by itself.
  useEffect(() => {
    if (!showDisclosure) return;
    const id = setTimeout(() => setShowDisclosure(false), DISCLOSURE_MS);
    return () => clearTimeout(id);
  }, [showDisclosure]);

  // Signed out (or not yet signed up): hands-free starts off for the next person to sign in on this device.
  useEffect(() => {
    if (me !== null) return;
    writeStored(HANDS_FREE_KEY, null);
    setHandsOn(false);
    setPermGate("ready");
    setFirstStart(false);
  }, [me]);

  // A page load with hands-free already on has had no tap: if the browser would still ask for the microphone, say so
  // and wait for a tap instead of starting a listener that Chrome would prompt for out of sight.
  useEffect(() => {
    if (!handsOn || permGate !== "checking") return;
    let current = true;
    Promise.resolve(live.current.capabilities.micPermission?.() ?? "unknown").then(
      (permission) => {
        if (current) setPermGate(permission === "prompt" ? "needs" : "ready");
      },
      () => current && setPermGate("ready"),
    );
    return () => {
      current = false;
    };
  }, [handsOn, permGate]);

  // The microphone permission changes outside the page (the prompt, the site settings): follow it, no reload needed.
  useEffect(() => {
    if (!handsOn) return;
    return live.current.capabilities.watchMicPermission?.((permission) => {
      if (permission === "denied") {
        setHandsError("blocked");
        return;
      }
      if (permission !== "granted" && permission !== "prompt") return;
      // Granted or asked again: a latched error is stale. Start over.
      failCount.current = 0;
      clearTimeout(retryTimer.current);
      setHandsError(null);
      setHandsErrorDetail(null);
      setRecUnsupported(false);
      setPermGate(permission === "granted" ? "ready" : "needs");
      if (live.current.state.micBlocked) dispatch({ type: "unblocked" });
      setWakeKick((n) => n + 1);
    });
  }, [handsOn]);

  // The browser may want a tap before it lets the mic open: the first tap anywhere asks again (inside that tap).
  useEffect(() => {
    if (!handsOn || handsError !== "denied") return;
    const again = () => {
      unlock();
      setHandsError(null);
      probe();
    };
    for (const name of GESTURES)
      document.addEventListener(name, again, { once: true, capture: true });
    return () => {
      for (const name of GESTURES) document.removeEventListener(name, again, true);
    };
  }, [handsOn, handsError, unlock, probe]);

  useEffect(
    () => () => {
      clearTimeout(retryTimer.current);
    },
    [],
  );

  useEffect(() => {
    const onVisible = () => {
      const visible = document.visibilityState !== "hidden";
      setPageVisible(visible);
      if (visible) setRecUnsupported(false); // the browser may have changed (a setting, a permission): try again
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // The callbacks are read through a ref: the listener must not be torn down and restarted by a re-render
  // (each heard word re-renders), or the words after "Hey" are lost in the gap.
  // Hands-free on: fetch the server's "Yes, go ahead" now, so it answers a wake word at once.
  useEffect(() => {
    if (!handsMode) return;
    for (const key of ["voice.wakePrompt", "voice.wakePromptAgain", "voice.sayAgain"])
      live.current.speech.prefetch?.(translate(lang, key), keyLang(lang, key));
  }, [handsMode, lang]);
  const handsFns = useRef({});
  handsFns.current = { send, open, runHeld, say, stopped: noteStopped };

  /** The wake listener ended by itself in a way that is not a wake: try again a few times, then say so for good. */
  const wakeFailed = useCallback((detail) => {
    const began = wakeStartedAt.current;
    wakeStartedAt.current = 0;
    // A listener that worked for a while before it failed starts the count again.
    if (began && Date.now() - began > WAKE_HEALTHY_MS) failCount.current = 0;
    failCount.current += 1;
    if (failCount.current > WAKE_RETRIES) {
      setHandsErrorDetail(detail ?? null);
      setHandsError("failed");
      return;
    }
    clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => setWakeKick((n) => n + 1), WAKE_RETRY_MS);
  }, []);
  handsFns.current.failed = wakeFailed;

  /**
   * The tone is already out. Say a short line ("Yes, go ahead"), wait until it ended and the wake listener's mic is
   * released, then open the normal engine for the sentence. The mic never opens under the voice. The turn stays a wake turn.
   */
  const acknowledge = useCallback(
    (lineKey, wakeHandle) => {
      const turnRun = run.current;
      const now = live.current.lang;
      const voice = live.current.speech;
      const began = Date.now();
      prompting.current = true;
      const done = soundLockedRef.current
        ? null
        : voice.speak?.(translate(now, lineKey), keyLang(now, lineKey), {
            alt: { text: translate("en", lineKey), lang: "en" },
            serverWaitMs: WAKE_PROMPT_SERVER_MS,
          })?.done;
      let ended = !done;
      Promise.race([
        Promise.resolve(done)
          .catch(() => {})
          .then(() => {
            ended = true;
          }),
        wait(WAKE_PROMPT_MAX_MS),
      ])
        .then(() => {
          // Cut short: late audio must not play into the open mic.
          if (!ended) voice.stopSpeaking?.();
        })
        .then(() => wait(Math.max(0, CUE_MS - (Date.now() - began))))
        .then(async () => {
          // Sound really gone (the audible signal), then the wake recogniser really ended.
          for (let waited = 0; voice.isAudible?.() && waited < AUDIBLE_WAIT_MS; waited += 50)
            await wait(50);
          await settled(wakeHandle?.stopped, WAKE_STOP_WAIT_MS);
        })
        .then(() => {
          prompting.current = false;
          // Cancelled, dismissed or switched off while the prompt was said: no mic.
          if (run.current !== turnRun || !live.current.handsOn) {
            rearm();
            return;
          }
          handsFns.current.open(live.current.engineKind, { tap: true, via: "wake" });
        });
    },
    [rearm],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: `lang` restarts the listener in the new language
  useEffect(() => {
    if (!handsMode || wakeBlocked) return;
    let handle = null;
    let startTimer = null;
    let started = false;
    // On a laptop a change said over a read-back is also recorded, and the recording (not the browser's words) goes to
    // the server's speech path. A phone cannot hold the recogniser and a recording at once.
    let under = null;
    const dropUnder = () => {
      under?.close();
      under = null;
    };
    // The listener is one-shot: whichever way it ends, the next one must be asked for.
    const ended = () => {
      clearTimeout(startTimer);
      wakeAlive.current = false;
      setWakeLive(false);
    };
    let timer = setTimeout(function arm() {
      if (
        session.current ||
        prompting.current ||
        !LISTENING_PHASES.includes(live.current.state.phase)
      ) {
        // the command listener has the mic (or a sentence is being sent): never two at once; look again, nothing else re-runs this effect
        timer = setTimeout(arm, WAKE_AFTER_SPEECH_MS);
        return;
      }
      wakeStartedAt.current = 0;
      if (
        handsMode === "cancel" &&
        !onPhone() &&
        live.current.engineKind === "recorder" &&
        canRecordUnder()
      )
        under = openUnder();
      handle = live.current.engines.wake?.listen({
        mode: handsMode,
        // A sentence just heard in Hindi is answered in Hindi ("nahi, 500"), whatever the screen language, and an English
        // screen is answered in Hinglish too: the English recogniser writes "nahi nahi" as "9 9".
        lang:
          handsMode === "cancel" &&
          (live.current.lang === "en" || /[\u0900-\u097F]/u.test(live.current.state.heard ?? ""))
            ? "hi-IN"
            : recognitionTag(live.current.lang),
        onStart: () => {
          clearTimeout(startTimer);
          started = true;
          // The first start of this listener only: the browser restarts it inside by itself and calls this each time.
          if (!wakeStartedAt.current) wakeStartedAt.current = Date.now();
          setFirstStart(false);
          setWakeLive(true);
        },
        onHeard: (text) => {
          setWakeHeard(text.slice(-70));
          // While a read-back waits, words being heard hold its countdown: a "nahi" begun in time is never cut off.
          if (handsMode === "cancel" && text.trim()) {
            under?.mark();
            const at = Date.now();
            if (!heardSince.current) heardSince.current = at;
            if (at - heardSince.current < HEARD_PAUSE_MAX_MS)
              heardUntil.current = at + HEARD_PAUSE_MS;
          }
        },
        // Felt the instant the phrase is matched, so the wait that follows is not dead air.
        guard: (heard) => {
          const voice = live.current.speech;
          if (!voice.isAudible?.()) return true;
          const words = (text) =>
            String(text ?? "")
              .toLowerCase()
              .split(/[^\p{L}\p{M}\p{N}]+/u)
              .filter(Boolean);
          const line = live.current.state.held?.line;
          const own = new Set([...words(line?.hi), ...words(line?.en)]);
          const said = words(heard);
          // Its own voice coming back, or a read-back that itself holds a "no" word: nothing is taken over the voice.
          if (!said.length || said.every((w) => own.has(w))) return false;
          if ([...own].some((w) => isCancel(w))) return false;
          // Over the voice only a clear yes, a clear no, or a change that starts with a no ("nahi, 1200").
          // The open mic hears the app with the person: its own words are dropped before the first words are read.
          const mine = said.filter((w) => !own.has(w));
          // "sorry not 400 500" is a change too: an English no-word first, then the amounts.
          const lead = mine.slice(0, 2);
          const englishNo = lead.some((w) => ENGLISH_NO.has(w)) && /\d/u.test(heard);
          if (!isConfirm(heard) && !isCancel(lead.join(" ")) && !englishNo) return false;
          voice.stopSpeaking?.();
          return true;
        },
        onMatch: () => {
          navigator.vibrate?.(60);
          if (onPhone()) live.current.speech.cue?.("wake");
        },
        // The sentence after the wake phrase: said in the same breath, or the next one up to a pause.
        onWake: (rest) => {
          ended();
          failCount.current = 0;
          if (session.current) {
            rearm();
            return;
          }
          // A stop phrase after the wake phrase is not a sentence (the listener says so itself; this is the second guard).
          if (rest && isStopCommand(rest)) {
            handsFns.current.stopped();
            rearm();
            return;
          }
          turnSeen.current = false;
          followCount.current = 0;
          setTurnVia("wake");
          setHandsTurnOn(true);
          live.current.speech.stopSpeaking();
          setWakeHeard("");
          live.current.speech.cue?.("wake");
          // A short buzz on a phone: it has started listening, even in a noisy shop.
          navigator.vibrate?.(80);
          // The browser's words are not the server's: with the recorder they are never sent as the sentence.
          // Only a device with no recorder (recognition alone) sends them.
          // A phone also sends them when a whole sentence came in the same breath: asking for it twice is the pain there.
          // The read-back and its countdown still guard a mishearing.
          if (
            rest &&
            (live.current.engineKind === "recognition" ||
              (onPhone() && rest.trim().split(/\s+/).length >= 3))
          ) {
            handsFns.current.send({ source: "device_speech", text: rest }, rest);
            rearm();
            return;
          }
          // One path for the wake phrase alone and with words: the spoken prompt, then the normal engine. When words were
          // said in the same breath the prompt asks for them again.
          acknowledge(rest ? "voice.wakePromptAgain" : "voice.wakePrompt", handle);
        },
        onCancel: () => {
          ended();
          dropUnder();
          handsFns.current.runHeld("cancel");
        },
        // "stop listening": the read-back is cancelled (never saved), or nothing starts. Nothing goes to /api/say.
        onStop: async () => {
          ended();
          if (live.current.state.phase === "held") {
            const outcome = await handsFns.current.runHeld("cancel");
            // Cancelled: the same note as any stop. A save, or a cancel that failed, keeps its own card.
            if (outcome === "cancelled") handsFns.current.stopped();
          } else handsFns.current.stopped();
          rearm();
        },
        onConfirm: () => {
          ended();
          handsFns.current.runHeld("commit");
        },
        // "nahi, 1600" or "parts 300" while the read-back waits. With the recorder the browser's words are not trusted:
        // the save is cancelled and the sentence is heard again by the server. Without it, the browser's text is sent.
        onEdit: async (text, meta) => {
          ended();
          // The stop check comes before send(): a stop phrase is never a change.
          if (isStopCommand(text)) {
            dropUnder();
            handsFns.current.runHeld("cancel");
            return;
          }
          // The recording of the change, when there is one: the server hears it, as it heard the sentence itself.
          const taken = under;
          under = null;
          const clip = heldRef.current?.review ? (taken?.close(), null) : await taken?.take();
          if (clip && clip.blob.size >= UNDER_MIN_BYTES && clip.blob.size <= MAX_CLIP_BYTES) {
            const audio =
              typeof File === "function"
                ? new File([clip.blob], clip.filename, { type: clip.type })
                : clip.blob;
            handsFns.current.send(
              { source: "voice", audio },
              undefined,
              live.current.state.context,
              { inPlace: true },
            );
            rearm();
            return;
          }
          // Bare digits and no recording: not a change (an English recogniser writes "nahi nahi" as "9 9").
          if (meta?.bare) {
            rearm();
            return;
          }
          const turnContext = live.current.state.context;
          // A sentence the server asked to be checked is never saved by a spoken change: cancel it, then send the change.
          if (heldRef.current?.review) {
            const result = await handsFns.current.runHeld("cancel");
            if (result !== "cancelled") {
              rearm();
              return;
            }
            handsFns.current.send({ source: "device_speech", text }, text, turnContext);
            rearm();
            return;
          }
          // The change goes with the card still on screen: the server saves the waiting sentence first, then applies
          // the change, and the new read-back takes the card's place. No thinking view, no second recording.
          handsFns.current.send({ source: "device_speech", text }, text, turnContext, {
            inPlace: true,
          });
          rearm();
        },
        onError: async (code, detail) => {
          ended();
          // Hands-free is off (only a read-back was listened under): the buttons still work, nothing is reported.
          if (!live.current.handsOn) return;
          if (code === "unsupported") {
            setRecUnsupported(true);
            return;
          }
          if (code === "needs_permission") {
            setPermGate("needs");
            return;
          }
          if (code === "failed") {
            handsFns.current.failed(detail);
            return;
          }
          // Not yet allowed (a tap may do it) or blocked for good in the browser's settings.
          const permission = await live.current.capabilities.micPermission?.();
          setHandsError(permission === "denied" ? "blocked" : "denied");
        },
      });
      wakeAlive.current = Boolean(handle);
      wakeHandle.current = handle ?? null;
      // No start event 6 s after it was asked: the browser is waiting for the person (permission) or it is stuck.
      startTimer = setTimeout(async () => {
        if (started || !wakeAlive.current) return;
        const permission = await live.current.capabilities.micPermission?.();
        if (started || !wakeAlive.current) return;
        handle?.stop();
        wakeAlive.current = false;
        // Hands-free is off (only a read-back was listened under): no hands-free error is shown for it.
        if (!live.current.handsOn) return;
        if (permission === "prompt") setPermGate("needs");
        else handsFns.current.failed("no_start");
      }, WAKE_START_MS);
    }, WAKE_AFTER_SPEECH_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(startTimer);
      wakeAlive.current = false;
      wakeHandle.current = null;
      handle?.stop();
      dropUnder();
      setWakeLive(false);
    };
  }, [handsMode, wakeBlocked, lang, wakeKick]);

  // Follow-up listen: after the app has said something that needs an answer, the mic opens by itself (no tap, with or
  // without hands-free): a read-back that waits (a correction, "haan", "nahi"), a question, a miss. It opens only once the
  // voice is really gone plus a beat, never under sound, only where the microphone is already allowed.
  const reviewHeld = reviewRequired;
  const missId =
    state.phase === "reply"
      ? replyId({ response: state.response, localError: state.localError, ending: state.ending })
      : null;
  // A read-back that was understood is not listened under: its countdown saves it, Edit changes it. Only a read-back
  // that asks for a yes (money guard) and the unclear replies (a question, a miss) open the mic.
  const followWanted = heldWaiting
    ? editAsked
      ? "correct"
      : reviewHeld
        ? "answer"
        : null
    : state.phase === "reply" &&
        !state.ending &&
        (state.response?.card?.kind === "question" || missId === "money_check")
      ? "answer"
      : state.phase === "reply" &&
          (FOLLOW_MISSES.has(missId) ||
            (missId === "nothing_saved" &&
              ASKS_AGAIN.has(
                state.response?.receipt?.reason?.code ?? state.response?.refused?.code,
              )))
        ? "again"
        : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new reply (state.response, localError, heldId) is a new chance
  useEffect(() => {
    if (!followWanted || audible || rbState === "preparing" || rbState === "blocked") return;
    if (!signedIn || !pageVisible || state.micBlocked || micHeldNow || !engineKind) return;
    if (followCount.current >= FOLLOW_MAX) return;
    // Hands-free with the browser's own words (no recorder) already hears "haan" / "nahi" / a change while a read-back waits.
    // With the recorder its words are not trusted and a change said into it would be said twice: open the recorder here.
    if (heldWaiting && handsMode === "cancel" && !followForced.current && engineKind !== "recorder")
      return;
    let on = true;
    const sounding = () => {
      const voice = live.current.speech;
      return voice.isAudible ? voice.isAudible() : (voice.isSpeaking?.() ?? false);
    };
    const timer = setTimeout(async () => {
      if (sounding() || session.current || prompting.current) return;
      prompting.current = true; // the wake listener does not start under the follow-up
      // Edit's pause ends here: the open mic is the pause now, and a missed listen puts the clock back.
      editingHeard.current = false;
      try {
        const caps = live.current.capabilities;
        const permission = (await caps.micPermission?.()) ?? "unknown";
        // A browser that cannot report the permission (iPhone Safari) is trusted once a recording has opened here.
        const allowed = permission === "granted" || (permission === "unknown" && micUsed.current);
        if (!on || !allowed || sounding() || session.current) return;
        const wake = wakeHandle.current;
        wake?.stop();
        await settled(wake?.stopped, WAKE_STOP_WAIT_MS);
        if (!on || sounding() || session.current) return;
        const now = live.current.state;
        followPrev.current = {
          held: now.held ? { msLeft: now.held.msLeft } : null,
          response: now.response,
          localError: now.localError,
          waitMinutes: now.waitMinutes,
          waitSeconds: now.waitSeconds,
        };
        followCount.current += 1;
        followForced.current = false;
        // A short tone first (replies are spoken, a label alone is missed), the mic opens after it, never under it.
        if (live.current.speech.cue?.("wake")) {
          await wait(CUE_MS);
          if (!on || sounding() || session.current) return;
        }
        open(live.current.engineKind, { follow: followWanted });
      } finally {
        prompting.current = false;
        rearm();
      }
    }, WAKE_AFTER_SPEECH_MS);
    return () => {
      on = false;
      clearTimeout(timer);
    };
  }, [
    followWanted,
    audible,
    rbState,
    signedIn,
    pageVisible,
    state.micBlocked,
    micHeldNow,
    engineKind,
    followNudge,
    handsMode,
    heldWaiting,
    heldId,
    state.response,
    state.localError,
    open,
    rearm,
  ]);

  // The turn ends when the loop goes back to idle after having left it (not on the idle before the first listen).
  useEffect(() => {
    if (!handsTurnOn) return;
    if (state.phase !== "idle") turnSeen.current = true;
    else if (turnSeen.current) setHandsTurnOn(false);
  }, [handsTurnOn, state.phase]);

  // Minimal tapping: a finished reply (saved, answered) clears itself some seconds after the voice stops, or at
  // once when the person goes to another screen; the dock goes back to its resting view. A question waits, and so
  // does an error the app worded itself: closing it drops what Retry would send.
  const replyKind = state.response?.card?.kind;
  const replyOver = state.phase === "reply" && !state.localError && replyKind !== "question";
  const detailOpen = state.detail;
  const asNote = phoneSurface({ ...state, detailOpen }) === "note";
  // biome-ignore lint/correctness/useExhaustiveDependencies: a reply that takes another's place gets its own time
  useEffect(() => {
    // A read-back still being fetched, spoken or waiting for a tap keeps its card: closing it would stop the voice.
    if (!replyOver || audible || rbState === "preparing" || rbState === "blocked") return;
    const path = window.location.pathname;
    // The web panel draws no note: its card keeps the longer time. The full sheet stays until it is closed.
    const ms = asNote && !isWebNow() ? NOTE_CLEARS_MS : REPLY_CLEARS_MS;
    const timer = detailOpen ? null : setTimeout(() => dismiss(), ms);
    const watch = setInterval(() => {
      if (window.location.pathname !== path) dismiss();
    }, 400);
    return () => {
      clearTimeout(timer);
      clearInterval(watch);
    };
  }, [replyOver, asNote, detailOpen, audible, rbState, dismiss, state.response]);

  // The "Heard:" line is for a moment, not for good.
  useEffect(() => {
    if (!wakeHeard) return;
    const timer = setTimeout(() => setWakeHeard(""), HEARD_CLEARS_MS);
    return () => clearTimeout(timer);
  }, [wakeHeard]);

  // A blocked mic comes back once the browser allows it again (the user changed the setting).
  const micBlocked = state.micBlocked;
  // Also while hands-free alone saw the block ("blocked" kept after switching off), or the switch stays disabled for good.
  useEffect(() => {
    if (!micBlocked && handsError !== "blocked") return;
    let on = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      const permission = await live.current.capabilities.micPermission();
      if (on && (permission === "granted" || permission === "prompt")) {
        setHandsError((was) => (was === "blocked" ? null : was));
        if (micBlocked) dispatch({ type: "unblocked" });
      }
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      on = false;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [micBlocked, handsError]);

  // Signed out: close the mic and forget the last reply.
  useEffect(() => {
    if (signedIn) return;
    session.current?.handle?.cancel();
    session.current = null;
    run.current += 1;
    lastAction.current = null;
    heldRef.current = null;
    heldMemo.current = null;
    heardSoFar.current = "";
    setPartial("");
    setLiveWords("off");
    setDraft(null);
    live.current.speech.stopSpeaking();
    setHandsTurnOn(false);
    dispatch({ type: "reset" });
  }, [signedIn]);

  // Leaving the app: release the mic and stop the voice.
  useEffect(
    () => () => {
      clearTimeout(dockTimer.current);
      session.current?.handle?.cancel();
      session.current = null;
      live.current.speech.stopSpeaking();
    },
    [],
  );

  const value = useMemo(
    () => ({
      phase: state.phase,
      inputMode: inputModeOf(state, micAvailable),
      micAvailable,
      micBlocked: state.micBlocked,
      secondsLeft: state.secondsLeft,
      levels: state.levels,
      heard: state.heard,
      response: state.response,
      localError: state.localError,
      waitMinutes: state.waitMinutes,
      waitSeconds: state.waitSeconds,
      // The sentence read back and not saved yet, or null: { id, line, commitAfterMs, msLeft,
      // secondsLeft, fraction (0..1 still to run), status "waiting" | "saving" | "cancelling", response }.
      held: state.held
        ? {
            ...state.held,
            secondsLeft: Math.ceil(state.held.msLeft / 1000),
            fraction:
              state.held.commitAfterMs > 0 ? state.held.msLeft / state.held.commitAfterMs : 0,
          }
        : null,
      // How a read-back ended: "cancelled" | "no_answer" | "gave_up" | "drifted" | null.
      ending: state.ending,
      // The phone: Details on the small note opens its full sheet, until the next reply, read-back or close.
      detailOpen: state.detail,
      openDetail,
      saveHeld,
      cancelHeld,
      resendHeard,
      setHeardEditing,
      editByVoice,
      speechLang: speechLang.speechLang,
      setSpeechLang: speechLang.setSpeechLang,
      speechLangRows: speechLang.rows,
      speechLangVisible: speechLang.visible,
      speaking,
      // Real sound is coming out now (false while a line is only being fetched).
      audible,
      // The read-back of the last spoken line: state "idle" | "preparing" | "playing" | "blocked" | "failed" |
      // "timed_out" | "complete"; `reason` is the failure code of speak() ("not-allowed", "auth", ...) or null;
      // `line` the text; `retry()` says the same line again (call it from a tap).
      readback: {
        state: rbState === "preparing" && audible ? "playing" : rbState,
        reason: rb.reason,
        line: readbackLine.current?.[0] ?? null,
        retry: retryReadback,
      },
      // True while Retry would send a recording again (the reply can then say "your recording is kept").
      keptRecording:
        lastAction.current?.kind === "say" && Boolean(lastAction.current.payload?.audio),
      highlightJobId: state.highlightJobId,
      context: state.context,
      // Hands-free: `available` false says why in `reason` ("unsupported" browser, "blocked" mic); `mode` is
      // what it listens for now ("wake" | "cancel" | null); `listening` is true once the browser really listens.
      // `handsTurn`: a turn (wake word or tap on the mic) the HandsFreeModal draws. False for a typed turn, and once the turn
      // needs a surface of its own (permission, answer, message, question: the usual ones draw those).
      handsTurn:
        handsTurnOn &&
        !["permission", "answer", "message", "question"].includes(surfaceKind(state) ?? ""),
      handsVia: turnVia,
      partial,
      // The listening on show is a follow-up listen the app opened by itself: "correct" (a read-back waits), "answer"
      // (a question) or "again" (a miss), else null. The screens word it.
      follow: state.phase === "listening" ? followKind : null,
      // Where the words of the turn come from: "live" (the server's live words), "preview" (the browser's recogniser,
      // desktop) or "off" (words appear after the server has heard). `micEngine`: "recorder" | "recognition" | null.
      liveWords: state.phase === "listening" ? liveWords : "off",
      micEngine: engineKind,
      // A typed sentence the server did not take: { text, seq }; the text boxes put it back. Null otherwise.
      draft,
      handsFree: {
        available: handsAvailable && !state.micBlocked && handsError !== "blocked",
        reason: !handsAvailable
          ? "unsupported"
          : state.micBlocked || handsError === "blocked"
            ? "blocked"
            : null,
        on: handsOn,
        mode: handsMode,
        listening: wakeLive,
        heard: wakeHeard,
        error: handsError,
        // The one truthful state: "off" | "needs_permission" | "starting" | "listening" | "speaking" | "busy" | "hidden" |
        // "error". "listening" only after the wake listener's own start event. `errorDetail`: the browser's error code
        // behind a "failed". `retry()` (call it inside a tap) starts over and asks for the microphone again.
        state: handsState,
        errorDetail: handsErrorDetail,
        retry: retryHandsFree,
        // A dock is on this screen (else the shell draws a compact switch). `disclosure`: the first-use line is due.
        docked: dockCount > 0,
        disclosure: showDisclosure && handsOn,
        set: setHandsFree,
      },
      attachDock,
      attachShell,
      // Hold the microphone for a recorder of the caller's own; the wake listener stands aside. Returns the release.
      holdWake: holdMic,
      setContext,
      startListening,
      stopListening,
      cancel,
      allowMic,
      explainMic,
      canTypeInstead,
      micWaiting,
      typeInstead,
      openTyping,
      closeTyping,
      submitText,
      choose,
      undo,
      retry,
      present,
      dismiss,
      stopSpeaking: stopVoice,
    }),
    [
      micWaiting,
      handsAvailable,
      handsOn,
      handsMode,
      handsState,
      handsErrorDetail,
      retryHandsFree,
      dockCount,
      showDisclosure,
      attachShell,
      wakeLive,
      handsError,
      handsTurnOn,
      turnVia,
      partial,
      followKind,
      liveWords,
      engineKind,
      draft,
      setHandsFree,
      state,
      micAvailable,
      speaking,
      audible,
      rb,
      rbState,
      retryReadback,
      attachDock,
      setContext,
      startListening,
      stopListening,
      cancel,
      allowMic,
      explainMic,
      canTypeInstead,
      typeInstead,
      openTyping,
      closeTyping,
      openDetail,
      submitText,
      choose,
      undo,
      retry,
      present,
      dismiss,
      stopVoice,
      saveHeld,
      cancelHeld,
      resendHeard,
      setHeardEditing,
      editByVoice,
      speechLang,
      wakeHeard,
    ],
  );

  // One live region says every change of the hands-free state to a screen reader.
  const [announce, setAnnounce] = useState("");
  const lastHandsState = useRef(handsState);
  // biome-ignore lint/correctness/useExhaustiveDependencies: said once per change of the state
  useEffect(() => {
    if (lastHandsState.current === handsState) return;
    lastHandsState.current = handsState;
    const words = handsStatusKey({
      available: handsAvailable && !state.micBlocked && handsError !== "blocked",
      reason: null,
      on: handsOn,
      state: handsState,
      error: handsError,
      mode: handsMode,
    });
    setAnnounce(translate(live.current.lang, words));
  }, [handsState]);

  // DEV only: what the hands-free loop is doing, for a look in the console and for a browser test.
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return;
    window.__kkHands = {
      state: handsState,
      dockCount,
      handsActive,
      handsMode,
      audible,
      handsError,
      wakeLive,
      phase: state.phase,
      sessionOpen: session.current !== null,
      wakeStats,
    };
  });

  useEffect(() => {
    if (!stopped) return;
    const id = setTimeout(() => setStopped(false), STOPPED_NOTE_MS);
    return () => clearTimeout(id);
  }, [stopped]);
  // Ctrl+Z / Cmd+Z on any page: take back the last save of this session; a quiet note when there is none.
  const [nothing, setNothing] = useState(false);
  useEffect(() => {
    if (!nothing) return;
    const id = setTimeout(() => setNothing(false), 2500);
    return () => clearTimeout(id);
  }, [nothing]);
  useEffect(() => {
    if (!signedIn) {
      clearUndo();
      return;
    }
    const onKeyDown = (event) =>
      undoShortcut(event, {
        busy: live.current.state.phase === "thinking",
        undo: () => live.current.undo(),
        nothing: () => setNothing(true),
      });
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [signedIn]);
  live.current.undo = undo;

  return (
    <VoiceContext.Provider value={value}>
      {signedIn ? <HandsFreeModal voice={value} /> : null}
      {signedIn && handsOn && handsAvailable && soundLocked ? (
        // The tap itself unlocks the sound (the document listener above); the button only gives it a target.
        <button
          type="button"
          style={{ ...NOTE, bottom: 72, pointerEvents: "auto", border: 0, cursor: "pointer" }}
        >
          {translate(lang, "voice.soundLocked")}
        </button>
      ) : null}
      {signedIn ? (
        <div aria-live="polite" data-hands-announce="" style={SR_ONLY}>
          {announce}
        </div>
      ) : null}
      {stopped ? (
        <div role="status" data-voice-stopped="" style={NOTE}>
          {translate(live.current.lang, "voice.stopped")}
        </div>
      ) : null}
      {nothing ? (
        <div role="status" style={NOTE}>
          {translate(live.current.lang, "voice.undo.nothing")}
        </div>
      ) : null}
      {PREVIEW ? (
        <Suspense fallback={null}>
          <PreviewVoice Context={VoiceContext} base={value}>
            {children}
          </PreviewVoice>
        </Suspense>
      ) : (
        children
      )}
    </VoiceContext.Provider>
  );
}

/** The voice loop's state and actions. See the contract at the top of VoiceProvider's value. */
export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error("useVoice needs a VoiceProvider");
  return ctx;
}
