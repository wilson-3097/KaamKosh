// The API seam. Every screen imports from here and nothing else of the API.
// Today every call goes to the mock in the browser; the live integration swaps the adapter.

import { newId } from "@/lib/ids.js";
import { ApiError, toApiError } from "./errors.js";
import { mockAdapter, setMockDelay } from "./mock/index.js";

export { ApiError, setMockDelay };

let adapter = mockAdapter;
let token = null;

/** Tell the seam which session to use. Null logs it out. */
export function setToken(next) {
  token = next || null;
}

/** Swap what answers the calls: `(name, { token, args, clientId }) => Promise`. */
export function setAdapter(next) {
  adapter = next ?? mockAdapter;
}

// A failure of these kinds may be sent again as the same action, so it keeps its client_id:
// for a short while, and only until some other action goes through. After that the same call
// is a new action and gets a new id (a kept id would replay the old answer and save nothing).
const RETRYABLE = new Set(["network", "in_progress", "server_error", "slow_down"]);
const RETRY_WINDOW_MS = 30 * 1000;
/** @type {Map<string, { id: string, at: number }>} */
const pendingIds = new Map();

function keptId(key) {
  const kept = pendingIds.get(key);
  if (kept && Date.now() - kept.at < RETRY_WINDOW_MS) return kept.id;
  pendingIds.delete(key);
  return null;
}

function actionKey(name, args) {
  return JSON.stringify([token, name, args], (_key, value) =>
    typeof Blob !== "undefined" && value instanceof Blob
      ? { blob: value.size, type: value.type }
      : value,
  );
}

/**
 * One call. `once` marks an action that saves: it carries a `client_id`, made here, one per
 * action and used again when that same action is retried after a failure. A caller that
 * passes its own id (`client_id` on `say`) is taken at its word instead.
 */
async function call(name, args, once = false, givenId = null) {
  let key = null;
  let clientId;
  if (once && givenId) {
    // The caller keeps one id per action itself (the voice loop does, for Retry).
    clientId = givenId;
  } else if (once) {
    key = actionKey(name, args);
    clientId = keptId(key) ?? newId();
    pendingIds.set(key, { id: clientId, at: Date.now() });
  }
  try {
    const result = await adapter(name, { token, args, clientId });
    // An action went through: every failed one before it is over, a later one is new.
    if (once) pendingIds.clear();
    return result;
  } catch (thrown) {
    const error = toApiError(thrown);
    if (key) {
      if (RETRYABLE.has(error.code)) pendingIds.set(key, { id: clientId, at: Date.now() });
      else pendingIds.delete(key);
    }
    throw error;
  }
}

/** Shapes: see ./types.js. Every call rejects with ApiError. */
export const api = {
  /** @returns {Promise<import("./types.js").Health>} */
  health: () => call("health", []),
  /** @returns {Promise<import("./types.js").LoginResponse>} */
  login: ({ mobile, otp }) => call("login", [{ mobile, otp }]),
  /** @returns {Promise<import("./types.js").Me>} */
  me: () => call("me", []),
  /** @returns {Promise<null>} */
  logout: () => call("logout", []),
  /** @returns {Promise<{ jobs: import("./types.js").JobSummary[] }>} */
  jobs: () => call("jobs", []),
  /** @returns {Promise<import("./types.js").JobDetail>} */
  job: (id) => call("job", [id]),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  editJob: (id, { field, value }) => call("editJob", [id, { field, value }], true),
  /**
   * @param {import("./types.js").SayRequest} request
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  say: ({ screen, source, text, audio, job_id, create, client_id }) =>
    call("say", [{ screen, source, text, audio, job_id, create }], true, client_id),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  undo: () => call("undo", [], true),
  /** @returns {Promise<import("./types.js").ManagerSummary | import("./types.js").SoloSummary>} */
  summary: () => call("summary", []),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  confirmAll: () => call("confirmAll", [], true),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  confirmJob: (id) => call("confirmJob", [id], true),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  markPaid: (id) => call("markPaid", [id], true),
  /** @returns {Promise<import("./types.js").SayResponse>} */
  decide: (updateId, { decision, reason }) =>
    call("decide", [updateId, { decision, reason }], true),
  /** @returns {Promise<import("./types.js").MyWork>} */
  myWork: () => call("myWork", []),
  /** @returns {Promise<import("./types.js").Passport>} */
  passport: (passportToken) => call("passport", [passportToken]),
  /** @returns {Promise<{ otp: string }>} */
  signup: ({ mobile, name }) => call("signup", [{ mobile, name }]),
  /** @returns {Promise<import("./types.js").LoginResponse>} */
  signupVerify: ({ mobile, otp, kind, team_code }) =>
    call("signupVerify", [{ mobile, otp, kind, team_code }]),
};
