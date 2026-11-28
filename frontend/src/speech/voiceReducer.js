// The voice loop as a pure state machine: idle -> permission -> listening -> thinking -> reply.
// It imports nothing, so it can be tested without a browser, a session or the API.

export const LISTEN_SECONDS = 25;
export const LEVEL_BARS = 38;

const NO_LEVELS = Object.freeze(Array(LEVEL_BARS).fill(0));
// The failures the app words itself. Anything else that fails is shown as no network.
const LOCAL_ERRORS = new Set(["network", "not_heard", "slow_down", "too_large", "not_saved"]);

/**
 * @typedef {object} VoiceState
 * @property {"idle" | "permission" | "listening" | "thinking" | "reply"} phase
 * @property {boolean} typing the user tapped Type: show the text box
 * @property {boolean} micBlocked the browser refused the microphone
 * @property {number} secondsLeft 25..0 while listening
 * @property {readonly number[]} levels 38 numbers 0..1, the newest last
 * @property {string | null} heard the sentence shown while thinking
 * @property {object | null} response the SayResponse on show
 * @property {null | "network" | "not_heard" | "slow_down" | "too_large" | "not_saved" | "mic_blocked"} localError
 * @property {number | null} waitMinutes with "slow_down": the minutes the server said to wait, when more than one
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
  };
}

/** The id of the job a response saved, or null. */
export function savedJobId(response) {
  const card = response?.card;
  if (card?.kind !== "saved") return null;
  return card.job?.id ?? null;
}

// Intents that change stored data whatever card they come with (names as in api/types.js).
const CHANGING_INTENTS = new Set(["undo", "confirm_jobs", "mark_paid", "decide"]);

/** True when a response changed stored data, so lists must be fetched again. */
export function changesData(response) {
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

/**
 * Actions:
 * `context` {screen, jobId} · `permission` · `listen` · `tick` · `level` {value} ·
 * `think` {heard?} · `reply` {response} · `fail` {error: "network" | "not_heard" | ..., waitMinutes?} ·
 * `blocked` · `unblocked` · `cancel` · `dismiss` · `typing` {open} · `reset`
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
      return {
        ...state,
        phase: "thinking",
        heard: action.heard === undefined ? state.heard : action.heard,
        response: null,
        localError: null,
        waitMinutes: null,
        highlightJobId: null,
        levels: NO_LEVELS,
      };
    case "reply":
      return {
        ...state,
        phase: "reply",
        response: action.response ?? null,
        localError: null,
        waitMinutes: null,
        highlightJobId: savedJobId(action.response),
        levels: NO_LEVELS,
      };
    // Held by the app itself: no network, nothing heard, asked to wait, too long to take, or
    // refused for good (not saved).
    case "fail":
      return {
        ...state,
        phase: "reply",
        response: null,
        localError: LOCAL_ERRORS.has(action.error) ? action.error : "network",
        waitMinutes: action.error === "slow_down" ? (action.waitMinutes ?? null) : null,
        highlightJobId: null,
        levels: NO_LEVELS,
      };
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
