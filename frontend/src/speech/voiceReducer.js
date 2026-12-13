// The voice loop as a pure state machine: idle -> permission -> listening -> thinking -> reply.
// It imports nothing, so it can be tested without a browser, a session or the API.

export const LISTEN_SECONDS = 30;
export const LEVEL_BARS = 38;

const NO_LEVELS = Object.freeze(Array(LEVEL_BARS).fill(0));
// The failures the app words itself. Anything else that fails is shown as no network.
const LOCAL_ERRORS = new Set(["network", "not_heard", "slow_down", "too_large", "not_saved"]);
// How a read-back ended when what is shown is not the saved answer itself.
const ENDINGS = new Set(["cancelled", "no_answer", "gave_up", "drifted"]);

/**
 * @typedef {object} VoiceState
 * @property {"idle" | "permission" | "listening" | "thinking" | "held" | "reply"} phase
 * @property {boolean} typing the user tapped Type: show the text box
 * @property {boolean} micBlocked the browser refused the microphone
 * @property {number} secondsLeft 30..0 while listening
 * @property {readonly number[]} levels 38 numbers 0..1, the newest last
 * @property {string | null} heard the sentence shown while thinking
 * @property {object | null} response the SayResponse on show
 * @property {null | "network" | "not_heard" | "slow_down" | "too_large" | "not_saved" | "mic_blocked"} localError
 * @property {number | null} waitMinutes with "slow_down": the minutes the server said to wait, when more than one
 * @property {number | null} waitSeconds with "slow_down": the seconds the server said to wait (up to a minute)
 * @property {null | { id: string, line: object, response: object, review?: { required: true, reasons: string[] }, commitAfterMs: number, endsAt: number, msLeft: number, status: "waiting" | "saving" | "cancelling" }} held
 *   the read-back on show (phase "held"): the sentence is NOT saved yet
 * @property {null | "cancelled" | "no_answer" | "gave_up" | "drifted"} ending how a read-back ended, with the reply
 * @property {boolean} detail Details was tapped on the phone's small note: the reply on show is drawn in its full sheet
 * @property {number | null} highlightJobId the job just saved, while the reply is open
 * @property {{ screen: string, jobId: number | null }} context
 */

/** @type {VoiceState} */
export const initialVoiceState = Object.freeze({
  phase: "idle",
  typing: false,
  micBlocked: false,
  secondsLeft: LISTEN_SECONDS,
  levels: NO_LEVELS,
  heard: null,
  response: null,
  localError: null,
  waitMinutes: null,
  waitSeconds: null,
  held: null,
  ending: null,
  detail: false,
  highlightJobId: null,
  context: Object.freeze({ screen: "jobs", jobId: null }),
});

/** Back to rest. A blocked mic keeps its banner. */
function rest(state) {
  return {
    ...state,
    phase: "idle",
    secondsLeft: LISTEN_SECONDS,
    levels: NO_LEVELS,
    heard: null,
    response: null,
    highlightJobId: null,
    localError: state.micBlocked ? "mic_blocked" : null,
    waitMinutes: null,
    waitSeconds: null,
    held: null,
    ending: null,
    detail: false,
  };
}

/** What the server heard, from a response: its transcript, not the preview the screen showed while listening. */
function serverHeard(response, fallback) {
  const text = response?.heard?.text ?? response?.transcript;
  return text === undefined || text === null || text === "" ? fallback : text;
}

/** The id of the job a response saved, or null. */
export function savedJobId(response) {
  const card = response?.card;
  if (card?.kind !== "saved") return null;
  return card.job?.id ?? null;
}

// Intents that change stored data whatever card they come with (names as in api/types.js).
const CHANGING_INTENTS = new Set([
  "undo",
  "confirm_jobs",
  "mark_paid",
  "decide",
  "edit_field",
  "schedule",
  "remove_job",
  "other_one",
]);

/** True when a response changed stored data, so lists must be fetched again. */
export function changesData(response) {
  // A read-back is not saved yet.
  if (response?.receipt?.status === "held" || response?.held) return false;
  const kind = response?.card?.kind;
  if (kind === "saved" || kind === "done") return true;
  // The receipt says so itself, whatever the card or the intent is called.
  if (response?.receipt?.saved === true) return true;
  return CHANGING_INTENTS.has(response?.intent);
}

/**
 * Which bottom control to show: the text box when there is no mic, the mic is blocked, or the
 * user tapped Type; otherwise the Type and Speak pills.
 * @param {VoiceState} state
 * @param {boolean} micAvailable
 * @returns {"voice" | "text"}
 */
export function inputModeOf(state, micAvailable) {
  return !micAvailable || state.micBlocked || state.typing ? "text" : "voice";
}

/** `{ required: true, reasons }` when the held response asks for a check before any save, else null. */
function reviewOf(response) {
  const review = response?.held?.review ?? response?.review ?? null;
  if (review?.required !== true) return null;
  return { required: true, reasons: Array.isArray(review.reasons) ? review.reasons : [] };
}

/**
 * Actions:
 * `context` {screen, jobId} · `permission` · `listen` · `tick` · `level` {value} ·
 * `think` {heard?} · `reply` {response, ending?} · `hold` {response, now} · `holdTick` {now} · `holdBusy` {status} · `fail` {error: "network" | "not_heard" | ..., waitMinutes?} ·
 * `detail` · `blocked` · `unblocked` · `cancel` · `dismiss` · `typing` {open} · `reset`
 * @param {VoiceState} state
 * @param {{ type: string, [key: string]: unknown }} action
 * @returns {VoiceState}
 */
export function voiceReducer(state, action) {
  switch (action.type) {
    case "context": {
      const screen = action.screen ?? state.context.screen;
      const jobId = action.jobId ?? null;
      if (screen === state.context.screen && jobId === state.context.jobId) return state;
      return { ...state, context: { screen, jobId } };
    }
    // The app's own screen saying why the mic is needed, before the browser asks.
    case "permission":
      return { ...rest(state), phase: "permission", localError: null };
    // The microphone is open.
    case "listen":
      return { ...rest(state), phase: "listening", micBlocked: false, localError: null };
    case "tick":
      if (state.phase !== "listening" || state.secondsLeft === 0) return state;
      return { ...state, secondsLeft: state.secondsLeft - 1 };
    case "level": {
      if (state.phase !== "listening") return state;
      const value = Math.max(0, Math.min(1, Number(action.value) || 0));
      return { ...state, levels: [...state.levels.slice(1), value] };
    }
    // A sentence, a recording or a tap is on its way to the API.
    case "think":
      // A spoken change to a read-back that waits: its card stays on screen while the change is read (no thinking view).
      if (action.inPlace && state.phase === "held" && state.held)
        return {
          ...state,
          heard: action.heard === undefined ? state.heard : action.heard,
          held: { ...state.held, status: "saving", updating: true },
        };
      return {
        ...state,
        phase: "thinking",
        heard: action.heard === undefined ? state.heard : action.heard,
        response: null,
        localError: null,
        waitMinutes: null,
        waitSeconds: null,
        held: null,
        ending: null,
        highlightJobId: null,
        levels: NO_LEVELS,
      };
    case "reply":
      return {
        ...state,
        phase: "reply",
        heard: serverHeard(action.response, state.heard),
        response: action.response ?? null,
        localError: null,
        waitMinutes: null,
        waitSeconds: null,
        held: null,
        ending: ENDINGS.has(action.ending) ? action.ending : null,
        detail: false,
        highlightJobId: savedJobId(action.response),
        levels: NO_LEVELS,
      };
    // The sentence was read back and waits: `response` is the held reply, `now` the clock.
    case "hold": {
      const held = action.response?.held;
      if (!held) return state;
      const total = Number.isFinite(held.commit_after_ms) ? held.commit_after_ms : 5000;
      return {
        ...state,
        phase: "held",
        heard: serverHeard(action.response, state.heard),
        response: action.response,
        localError: null,
        waitMinutes: null,
        waitSeconds: null,
        ending: null,
        detail: false,
        highlightJobId: null,
        levels: NO_LEVELS,
        held: {
          id: held.id,
          line: held.line,
          // The server wants a person to look first: no automatic save (review: { required, reasons }).
          ...(reviewOf(action.response) ? { review: reviewOf(action.response) } : {}),
          response: action.response,
          commitAfterMs: total,
          endsAt: action.now + total,
          msLeft: total,
          status: "waiting",
        },
      };
    }
    case "holdTick": {
      const held = state.held;
      if (held?.status !== "waiting") return state;
      // Paused while the read-back is spoken aloud: the time to answer starts when the voice stops.
      if (action.paused) return { ...state, held: { ...held, endsAt: action.now + held.msLeft } };
      const msLeft = Math.max(0, held.endsAt - action.now);
      return msLeft === held.msLeft ? state : { ...state, held: { ...held, msLeft } };
    }
    // The save or the cancel of the read-back is on its way.
    case "holdBusy": {
      const held = state.held;
      if (!held || held.status === action.status) return state;
      return { ...state, held: { ...held, status: action.status, msLeft: held.msLeft } };
    }
    // Held by the app itself: no network, nothing heard, asked to wait, too long to take, or
    // refused for good (not saved).
    case "fail":
      return {
        ...state,
        phase: "reply",
        response: null,
        localError: LOCAL_ERRORS.has(action.error) ? action.error : "network",
        waitMinutes: action.error === "slow_down" ? (action.waitMinutes ?? null) : null,
        waitSeconds: action.error === "slow_down" ? (action.waitSeconds ?? null) : null,
        held: null,
        ending: null,
        detail: false,
        highlightJobId: null,
        levels: NO_LEVELS,
      };
    // Details on the phone's small note: its full sheet opens. Every new reply, read-back and close puts it back.
    case "detail":
      return state.detail ? state : { ...state, detail: true };
    // The browser refused the mic: the text box with its banner, and no sheet.
    case "blocked":
      return rest({ ...state, micBlocked: true, typing: true });
    // The browser allows the mic again: the banner goes and the Speak control comes back.
    case "unblocked":
      if (!state.micBlocked) return state;
      return {
        ...state,
        micBlocked: false,
        typing: false,
        localError: state.localError === "mic_blocked" ? null : state.localError,
      };
    case "cancel":
      return rest(state);
    // The reply is closed: the Type and Speak pills come back, unless the mic is blocked.
    case "dismiss":
      return rest({ ...state, typing: state.micBlocked });
    case "typing":
      if (state.typing === Boolean(action.open)) return state;
      return { ...state, typing: Boolean(action.open) };
    // Signed out: nothing of the last person stays.
    case "reset":
      return { ...initialVoiceState, context: state.context };
    default:
      return state;
  }
}
