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
import { keyLang, lineLang, pickLine, translate, useLang } from "@/i18n/index.jsx";
import { isDeskNow } from "@/layouts/useIsWide.js";
import { newId } from "@/lib/ids.js";
import { readStored, writeStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import { micPermission, pickEngine } from "@/speech/capabilities.js";
import { start as startRecognition } from "@/speech/recognition.js";
import { start as startRecorder } from "@/speech/recorder.js";
import { isSpeaking, onSpeakingChange, speak, stopSpeaking } from "@/speech/speak.js";
import {
  readSpeechLang,
  SPEECH_TAGS,
  storedSpeechLang,
  useSpeechLang,
} from "@/speech/speechLang.js";
import {
  changesData,
  initialVoiceState,
  inputModeOf,
  voiceReducer,
} from "@/speech/voiceReducer.js";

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
// The real API may listen (6 s), ask the model (4 s a try) and then answer an accounts question
// with a second call, so the wait is longer than any of those together.
const SAY_TIMEOUT_MS = 30000;
const BUSY_WAIT_MS = 1000;
const BUSY_TRIES = 10;
// The read-back: the clock ticks this often; the server saves a sentence nobody answered after 20 s.
// The server refuses a recording over this many bytes (MAX_AUDIO_BYTES of @/api).
const MAX_CLIP_BYTES = 800000;
const HOLD_TICK_MS = 200;
const SERVER_SWEEP_MS = 20000;
const HOLD_TRIES = 4;
const HOLD_RETRY_MS = 1500;
const LEVEL_EVERY_MS = 70;
const CHANGED_KEYS = [
  ["jobs"],
  ["job"],
  ["summary"],
  ["brief"],
  ["today"],
  ["mywork"],
  ["hisaab"],
  ["customer"],
];
// What a "no such job" answer makes stale: the list, and every open job page (["job", id]).
const GONE_KEYS = [["jobs"], ["job"]];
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
};
const DEFAULT_CAPABILITIES = { pickEngine, micPermission };
const DEFAULT_SPEECH = { speak, stopSpeaking, isSpeaking, onSpeakingChange };

/** The voice loop's context. Exported for the DEV previews and for tests that supply their own value. */
export const VoiceContext = createContext(null);

// DEV server only: ?voice=<name> draws a fixture state (./dev/PreviewVoice.jsx). Never in a build, never in the tests.
const PREVIEW = import.meta.env.DEV && import.meta.env.MODE !== "test";
// Lazy, so a build holds neither the preview nor the fixtures it draws from.
const PreviewVoice = PREVIEW ? lazy(() => import("./dev/PreviewVoice.jsx")) : null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const speechLang = useSpeechLang();

  const mode = me?.mode ?? null;
  const signedIn = me !== null && me !== undefined;
  const engineKind = useMemo(() => capabilities.pickEngine(mode), [capabilities, mode]);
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
  };

  const run = useRef(0); // grows with every new action; a late result of an old one is not shown
  const session = useRef(null); // the open engine: { handle, kind, started }
  const lastAction = useRef(null); // what Retry sends again
  const lastLevel = useRef(0);
  const docks = useRef(0); // how many VoiceDocks are on screen
  const dockTimer = useRef(null);
  const explainFor = useRef(null); // { onAllow, onType } of a caller that asked for the mic explainer
  const heldRef = useRef(null); // the read-back being waited on: { id, startedAt, busy }

  useEffect(() => speech.onSpeakingChange?.(setSpeaking), [speech]);

  // Any tap stops the voice.
  useEffect(() => {
    if (!speaking) return;
    const stop = () => live.current.speech.stopSpeaking();
    document.addEventListener("pointerdown", stop, true);
    return () => document.removeEventListener("pointerdown", stop, true);
  }, [speaking]);

  /** `spokenIn`: the language the text is really in, which is English when the screen's language had no text. */
  const say = useCallback((line, spokenIn) => {
    const { speech: voice, lang: now } = live.current;
    // Phones and tablets speak. A desktop-class pointer is silent, in either design.
    if (!line || isDeskNow()) return;
    voice.speak(line, spokenIn ?? now);
  }, []);

  /** Say a reply aloud in the language the speaker used (`reply_lang`), else the screen's. */
  const sayReply = useCallback(
    (response, line) => {
      const spoken = response?.reply_lang ?? live.current.lang;
      say(pickLine(spoken, line), lineLang(spoken, line));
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
      say(translate(now, words.key, words.vars), keyLang(now, words.key));
    },
    [say],
  );

  /** What every response does, shown or not: the mode, fresh lists, and the voice. */
  const take = useCallback(
    (response, show) => {
      if (!response) return;
      const { setMode: applyMode, queryClient: client } = live.current;
      if (response.mode) applyMode(response.mode);
      if (changesData(response)) {
        for (const queryKey of CHANGED_KEYS) client.invalidateQueries({ queryKey });
      }
      if (!show) return;
      // Read back, not saved yet: the countdown starts, and the line is spoken.
      if (response.held) {
        heldRef.current = { id: response.held.id, startedAt: Date.now(), busy: false };
        dispatch({ type: "hold", response, now: Date.now() });
        sayReply(response, response.held.line ?? response.reply);
        return;
      }
      dispatch({ type: "reply", response });
      sayReply(response, response.reply);
    },
    [sayReply],
  );

  /** Save or cancel the read-back. Asks again on a failure that may pass; never waits for ever. */
  const runHeld = useCallback(
    async (which) => {
      const held = heldRef.current;
      if (!held || held.busy) return;
      held.busy = true;
      dispatch({ type: "holdBusy", status: which === "commit" ? "saving" : "cancelling" });
      let result = null;
      for (let attempt = 0; attempt < HOLD_TRIES; attempt += 1) {
        try {
          result = await (which === "commit" ? api.commitHeld(held.id) : api.cancelHeld(held.id));
          break;
        } catch (error) {
          if (heldRef.current !== held) return;
          if (error?.code === "no_session") {
            heldRef.current = null;
            dispatch({ type: "cancel" });
            live.current.logout?.();
            return;
          }
          if (isFinalFailure(error)) {
            heldRef.current = null;
            failWith("not_saved");
            return;
          }
          if (attempt === HOLD_TRIES - 1) {
            // Kept for Retry: the same call is safe to send again.
            held.busy = false;
            lastAction.current = { kind: "held", which };
            failWith("network");
            return;
          }
          await wait(HOLD_RETRY_MS);
        }
      }
      if (heldRef.current !== held) return;
      heldRef.current = null;
      const late = Date.now() - held.startedAt >= SERVER_SWEEP_MS;
      const outcome = result?.outcome;
      const response = result?.response ?? null;
      if (outcome === "saved" && response) {
        take(response, false);
        dispatch({ type: "reply", response, ending: late ? "no_answer" : null });
      } else if (outcome === "drifted" && response) {
        dispatch({ type: "reply", response, ending: "drifted" });
        sayReply(response, response.reply);
      } else if (outcome === "cancelled") {
        dispatch({ type: "reply", response, ending: "cancelled" });
      } else {
        dispatch({ type: "reply", response: null, ending: "gave_up" });
      }
    },
    [take, failWith, sayReply],
  );

  /** The reader closed the card without answering: the sentence is kept, as after the countdown. */
  const flushHeld = useCallback(() => {
    const held = heldRef.current;
    if (!held) return;
    heldRef.current = null;
    if (held.busy) return;
    api.commitHeld(held.id).then(
      (result) => {
        if (result?.outcome === "saved") {
          for (const queryKey of CHANGED_KEYS)
            live.current.queryClient.invalidateQueries({ queryKey });
        }
      },
      () => {},
    );
  }, []);

  const perform = useCallback(
    async (action) => {
      run.current += 1;
      const mine = run.current;
      lastAction.current = action;
      try {
        // Too late to show, but the server did save it: the lists must still be fetched again.
        const response = await callAction(action, (late) => take(late, false));
        // The server asked for the same thing again (retry: true): keep it for the Retry button.
        const again = response?.card?.kind === "error" && response.card.retry === true;
        if (mine === run.current && !again) lastAction.current = null;
        take(response, mine === run.current);
      } catch (error) {
        // The session is gone: sign out here too, instead of calling it a network failure.
        if (error?.code === "no_session") {
          if (mine === run.current) {
            lastAction.current = null;
            dispatch({ type: "cancel" });
          }
          live.current.logout?.();
          return;
        }
        if (mine !== run.current) return;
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
            for (const queryKey of GONE_KEYS)
              live.current.queryClient.invalidateQueries({ queryKey });
          }
          failWith("not_saved");
        } else failWith("network");
      }
    },
    [take, failWith],
  );

  const send = useCallback(
    (fields, heard) => {
      const { context } = live.current.state;
      live.current.speech.stopSpeaking();
      // A new sentence while a read-back waits: the server saves the waiting one first.
      const sweeping = heldRef.current !== null && !heldRef.current.busy;
      heldRef.current = null;
      dispatch({ type: "think", heard });
      // A spoken sentence is read back before it is saved (hold); a typed one or a tap is deliberate.
      const spoken = fields.source === "voice" || fields.source === "device_speech";
      // One client_id per action: Retry sends this same payload again.
      perform({
        kind: "say",
        payload: {
          screen: context.screen,
          job_id: context.jobId,
          client_id: newId(),
          ...(spoken ? { hold: true } : {}),
          ...(fields.audio ? { lang: readSpeechLang() } : {}),
          ...fields,
        },
      }).then(() => {
        if (!sweeping) return;
        for (const queryKey of CHANGED_KEYS)
          live.current.queryClient.invalidateQueries({ queryKey });
      });
    },
    [perform],
  );

  const blockMic = useCallback(() => {
    session.current = null;
    dispatch({ type: "blocked" });
  }, []);

  const open = useCallback(() => {
    const { engineKind: kind, engines: all, lang: now, speech: voice } = live.current;
    if (session.current || !kind || !all[kind]) return;
    voice.stopSpeaking();
    run.current += 1;
    const mine = run.current;
    const current = { handle: null, kind, started: false };
    session.current = current;

    const handle = all[kind].start({
      // The language chosen for speaking wins; before one is chosen the screen's language decides.
      lang: storedSpeechLang() ? SPEECH_TAGS[storedSpeechLang()] : now === "en" ? "en-IN" : "hi-IN",
      onStart: () => {
        if (session.current !== current) return;
        current.started = true;
        dispatch({ type: "listen" });
      },
      onLevel: (value) => {
        if (session.current !== current) return;
        const at = Date.now();
        if (at - lastLevel.current < LEVEL_EVERY_MS) return;
        lastLevel.current = at;
        dispatch({ type: "level", value });
      },
    });
    current.handle = handle;

    handle.result.then(
      (result) => {
        if (session.current !== current || mine !== run.current) return;
        session.current = null;
        if (kind === "recorder") {
          // A clip over the server's limit would only be refused: say so here.
          if (result.blob?.size > MAX_CLIP_BYTES) {
            failWith("too_large");
            return;
          }
          const audio =
            typeof File === "function"
              ? new File([result.blob], result.filename, { type: result.type })
              : result.blob;
          send({ source: "voice", audio }, null);
          return;
        }
        const text = String(result?.text ?? "").trim();
        if (text) send({ source: "device_speech", text }, text);
        else failWith("not_heard");
      },
      (error) => {
        if (session.current !== current || mine !== run.current) return;
        session.current = null;
        const code = error?.code;
        if (code === "cancelled") dispatch({ type: "cancel" });
        // Only a real refusal blocks the mic; any other failure can be tried again.
        else if (code === "denied") blockMic();
        else if (code === "network") {
          lastAction.current = null;
          failWith("network");
        } else failWith("not_heard");
      },
    );
  }, [send, failWith, blockMic]);

  const startListening = useCallback(async () => {
    explainFor.current = null;
    const { state: now, engineKind: kind, capabilities: caps } = live.current;
    if (!kind || session.current) return;
    if (now.phase === "listening" || now.phase === "thinking") return;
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
    open();
  }, [open, blockMic]);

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
    writeStored(ASKED_KEY, true);
    const caller = explainFor.current;
    explainFor.current = null;
    if (caller) {
      dispatch({ type: "cancel" });
      caller.onAllow?.();
      return;
    }
    open();
  }, [open]);

  // `openTyping: false` (the web dialog) leaves the phone's typing flag alone when no caller is pending.
  const typeInstead = useCallback((opts) => {
    const caller = explainFor.current;
    explainFor.current = null;
    dispatch({ type: "cancel" });
    if (caller) caller.onType?.();
    else if (opts?.openTyping !== false) dispatch({ type: "typing", open: true });
  }, []);

  const cancel = useCallback(() => {
    explainFor.current = null;
    const current = session.current;
    session.current = null;
    run.current += 1;
    lastAction.current = null;
    current?.handle?.cancel();
    flushHeld();
    dispatch({ type: "cancel" });
  }, [flushHeld]);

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

  const submitText = useCallback(
    (raw) => {
      const text = String(raw ?? "").trim();
      if (!text || live.current.state.phase === "thinking") return;
      if (session.current) {
        session.current.handle?.cancel();
        session.current = null;
      }
      send({ source: "typed", text }, text);
    },
    [send],
  );

  const choose = useCallback(
    (choice) => {
      if (!choice || live.current.state.phase === "thinking") return;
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
    [send],
  );

  const undo = useCallback(() => {
    if (live.current.state.phase === "thinking") return;
    live.current.speech.stopSpeaking();
    dispatch({ type: "think", heard: null });
    perform({ kind: "undo" });
  }, [perform]);

  const retry = useCallback(() => {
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
  }, [perform, startListening, runHeld]);

  const present = useCallback(
    (response, { show = true } = {}) => {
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
      run.current += 1;
      lastAction.current = null;
      take(response, true);
    },
    [take],
  );

  const dismiss = useCallback(() => {
    explainFor.current = null;
    const current = session.current;
    session.current = null;
    run.current += 1;
    lastAction.current = null;
    current?.handle?.cancel();
    live.current.speech.stopSpeaking();
    flushHeld();
    dispatch({ type: "dismiss" });
  }, [flushHeld]);

  /**
   * A VoiceDock is on screen; call the returned function when it leaves. When the last one is
   * gone (a page without a dock), the loop ends: the mic closes and nothing is shown later.
   */
  const attachDock = useCallback(() => {
    docks.current += 1;
    clearTimeout(dockTimer.current);
    return () => {
      docks.current -= 1;
      clearTimeout(dockTimer.current);
      // One tick later, so going from one page with a dock to another changes nothing.
      dockTimer.current = setTimeout(() => {
        if (docks.current > 0 || live.current.state.phase === "idle") return;
        dismiss();
      }, 0);
    };
  }, [dismiss]);

  const setContext = useCallback((next) => {
    dispatch({ type: "context", screen: next?.screen, jobId: next?.jobId ?? null });
  }, []);
  const openTyping = useCallback(() => dispatch({ type: "typing", open: true }), []);
  const closeTyping = useCallback(() => dispatch({ type: "typing", open: false }), []);
  const stopVoice = useCallback(() => live.current.speech.stopSpeaking(), []);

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

  // The read-back's clock: a tick every 200 ms, and the save when it runs out.
  const heldId = state.held?.id;
  const heldStatus = state.held?.status;
  const heldMsLeft = state.held?.msLeft;
  useEffect(() => {
    if (!heldId || heldStatus !== "waiting") return;
    const timer = setInterval(() => dispatch({ type: "holdTick", now: Date.now() }), HOLD_TICK_MS);
    return () => clearInterval(timer);
  }, [heldId, heldStatus]);
  useEffect(() => {
    if (heldId && heldStatus === "waiting" && heldMsLeft === 0) runHeld("commit");
  }, [heldId, heldStatus, heldMsLeft, runHeld]);
  const saveHeld = useCallback(() => runHeld("commit"), [runHeld]);
  const cancelHeld = useCallback(() => runHeld("cancel"), [runHeld]);

  // A blocked mic comes back once the browser allows it again (the user changed the setting).
  const micBlocked = state.micBlocked;
  useEffect(() => {
    if (!micBlocked) return;
    let on = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      const permission = await live.current.capabilities.micPermission();
      if (on && (permission === "granted" || permission === "prompt")) {
        dispatch({ type: "unblocked" });
      }
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      on = false;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [micBlocked]);

  // Signed out: close the mic and forget the last reply.
  useEffect(() => {
    if (signedIn) return;
    session.current?.handle?.cancel();
    session.current = null;
    run.current += 1;
    lastAction.current = null;
    heldRef.current = null;
    live.current.speech.stopSpeaking();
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
      saveHeld,
      cancelHeld,
      speechLang: speechLang.speechLang,
      setSpeechLang: speechLang.setSpeechLang,
      speechLangRows: speechLang.rows,
      speechLangVisible: speechLang.visible,
      speaking,
      // True while Retry would send a recording again (the reply can then say "your recording is kept").
      keptRecording:
        lastAction.current?.kind === "say" && Boolean(lastAction.current.payload?.audio),
      highlightJobId: state.highlightJobId,
      context: state.context,
      attachDock,
      setContext,
      startListening,
      stopListening,
      cancel,
      allowMic,
      explainMic,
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
      state,
      micAvailable,
      speaking,
      attachDock,
      setContext,
      startListening,
      stopListening,
      cancel,
      allowMic,
      explainMic,
      typeInstead,
      openTyping,
      closeTyping,
      submitText,
      choose,
      undo,
      retry,
      present,
      dismiss,
      stopVoice,
      saveHeld,
      cancelHeld,
      speechLang,
    ],
  );

  return (
    <VoiceContext.Provider value={value}>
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
