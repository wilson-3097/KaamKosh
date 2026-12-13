// The API seam. Every screen imports from here and nothing else of the API.
// The calls go to the real API over HTTP (./live). The in-browser mock answers instead in the
// tests, and in a dev server started with VITE_API=mock (no backend needed). A build takes the
// mock only when it also says VITE_ALLOW_MOCK_BUILD=true, so a stray VITE_API=mock never ships it.

import { newId } from "@/lib/ids.js";
import { pdfTable } from "@/lib/pdfTable.js";
import { clearUndo, noteAnswer } from "@/lib/undoStack.ts";
import { ApiError, toApiError } from "./errors.js";
import { cleanFilters } from "./filters.js";
import { liveAdapter } from "./live/index.js";

// the jobs PDF: column shares, and the number columns drawn right-aligned (as the API does)
const PDF_WIDTHS = [4, 8, 14, 30, 9, 8, 8, 8, 8, 8];
const PDF_RIGHT = [5, 6, 7, 8, 9];

import { installMockReset, mockAdapter, setMockDelay } from "./mock/index.js";

export { ApiError, setMockDelay };

/**
 * The largest recording the server takes (bytes). A clip over it is refused with `too_large`
 * (413), the same code as a sentence over 300 characters: check the clip first, and say
 * "too long" when it is over, without asking the server.
 */
export const MAX_AUDIO_BYTES = 800000;

/**
 * Which adapter an environment asks for. The tests always get the mock. Anything else gets it
 * only when asked (VITE_API=mock) and allowed: a dev server, or a build that says
 * VITE_ALLOW_MOCK_BUILD=true.
 * @param {Record<string, unknown>} [env] import.meta.env
 * @returns {"live" | "mock"}
 */
export function apiKindOf(env = {}) {
  if (env.MODE === "test") return "mock";
  const allowed = env.DEV === true || env.VITE_ALLOW_MOCK_BUILD === "true";
  return env.VITE_API === "mock" && allowed ? "mock" : "live";
}

/** Say so, once, when the mock answers outside the tests: nobody should take it for the real API. */
export function announceMock(kind, env = {}) {
  if (kind !== "mock" || env.MODE === "test") return;
  console.info("KaamKosh: the in-browser mock API is answering, nothing is sent to a server.");
}

/**
 * What answers the calls, picked once when the app loads: "live" or "mock". The same rule as
 * apiKindOf, spelled out on import.meta.env so the bundler knows the answer while it builds
 * and leaves the whole mock out of a live build.
 */
export const API_KIND =
  import.meta.env.MODE === "test" ||
  (import.meta.env.VITE_API === "mock" &&
    (import.meta.env.DEV || import.meta.env.VITE_ALLOW_MOCK_BUILD === "true"))
    ? "mock"
    : "live";

const defaultAdapter = API_KIND === "mock" ? mockAdapter : liveAdapter;
if (API_KIND === "mock") installMockReset();
announceMock(API_KIND, import.meta.env);

let adapter = defaultAdapter;
let token = null;

/** The session token the HTTP client sends now, for a channel that cannot send a header (the live-words socket). */
export const currentToken = () => token;

/** Tell the seam which session to use. Null logs it out. */
export function setToken(next) {
  if ((next || null) !== token) clearUndo();
  token = next || null;
}

/**
 * Swap what answers the calls: `(name, { token, args, clientId, timeoutMs }) => Promise`.
 * Null puts the default back.
 */
export function setAdapter(next) {
  adapter = next ?? defaultAdapter;
}

// A failure of these kinds may be sent again as the same action, so it keeps its client_id:
// for a while after it failed, and only until some other action goes through. After that the same call
// is a new action and gets a new id (a kept id would replay the old answer and save nothing).
// The key holds the call's name, so an id is only ever sent again to the route it was made for
// (the API refuses a client_id it has seen on another route).
const RETRYABLE = new Set(["network", "in_progress", "server_error", "slow_down"]);
// The window opens when the call fails, not when it starts: a call still on its way (the voice
// loop gives up after 30 s, the request itself after 60 s) never loses its id, and a Retry
// tapped a while after the failure is still the same action.
const RETRY_WINDOW_MS = 2 * 60 * 1000;
/** `at`: when the call failed; null while it is still on its way. */
/** @type {Map<string, { id: string, at: number | null }>} */
const pendingIds = new Map();

function keptId(key) {
  const kept = pendingIds.get(key);
  if (kept && (kept.at === null || Date.now() - kept.at < RETRY_WINDOW_MS)) return kept.id;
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
async function call(name, args, once = false, givenId = null, options = {}) {
  let key = null;
  let clientId;
  if (once && givenId) {
    // The caller keeps one id per action itself (the voice loop does, for Retry).
    clientId = givenId;
  } else if (once) {
    key = actionKey(name, args);
    clientId = keptId(key) ?? newId();
    pendingIds.set(key, { id: clientId, at: null });
  }
  const sent = token;
  try {
    const result = await adapter(name, { token: sent, args, clientId, ...options });
    // An action went through: every failed one before it is over, a later one is new.
    if (once) pendingIds.clear();
    noteAnswer(name, result, clientId, name === "undo" ? args[0] : undefined);
    return result;
  } catch (thrown) {
    const error = toApiError(thrown);
    // A refusal of a session that is no longer the one in use (a call made before a sign-out or
    // a new sign-in, answered late) says nothing about the current session: it must not sign it out.
    if (error.code === "no_session" && sent !== token) error.stale = true;
    // Only while the id is still this action's: an action that went through meanwhile cleared it,
    // and a late failure of an older try must not bring it back.
    if (key && pendingIds.get(key)?.id === clientId) {
      if (RETRYABLE.has(error.code)) pendingIds.set(key, { id: clientId, at: Date.now() });
      else pendingIds.delete(key);
    }
    throw error;
  }
}

/** Leave out what was not given: a blank team code is no team code, not an empty field. */
function given(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") out[key] = value;
  }
  return out;
}

/** Shapes: see ./types.js. Every call rejects with ApiError. */
export const api = {
  /** @returns {Promise<import("./types.js").Health>} */
  health: () => call("health", []),
  /** @returns {Promise<import("./types.js").LoginResponse>} */
  login: ({ mobile, otp }) => call("login", [{ mobile, otp }]),
  /**
   * Ask for the code of a number, once per tap. Demo: the reply shows it (`otp`). Real SMS: `sent`, with the wait before
   * a resend. Rejects not_found when the server keeps the code hidden; slow_down, otp_cap, otp_failed when it will not send.
   * @returns {Promise<import("./types.js").LoginOtpResponse>}
   */
  loginOtp: ({ mobile }) => call("loginOtp", [{ mobile }]),
  /**
   * @param {{ timeoutMs?: number }} [options] how long to wait for the answer (the live API only)
   * @returns {Promise<import("./types.js").Me>}
   */
  me: ({ timeoutMs } = {}) => call("me", [], false, null, given({ timeoutMs })),
  /** @returns {Promise<null>} */
  logout: () => call("logout", []),
  /**
   * The shop's jobs, whole or filtered (see ./filters.js). The counts are the whole shop's.
   * @param {import("./filters.js").JobFilters} [filters]
   * @returns {Promise<import("./types.js").JobList>}
   */
  jobs: (filters) => call("jobs", [cleanFilters(filters)]),
  /** @returns {Promise<import("./types.js").JobDetail>} */
  job: (id) => call("job", [id]),
  /**
   * Fix one field by typing (`PATCH /api/jobs/:id`): `customer`, `vehicle`, `complaint`, `amount`
   * (whole rupees above 0), `finding`, `work_done` (text), `parts_cost` (whole rupees, 0 clears
   * it; the manager's or owner's), `payment` (`"paid"`, or the whole rupees received now; the
   * manager's or owner's). `value` is a string or, for money, a number. After a cost or amount
   * edit read the job again: profit follows. A refusal (a locked job, a technician) comes back as
   * a reply with `refused` set; undo with `api.undo()`.
   * @param {number} id
   * @param {{ field: "customer" | "vehicle" | "complaint" | "amount" | "finding" | "work_done" | "parts_cost" | "payment", value: string | number }} edit
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  editJob: (id, { field, value }) => call("editJob", [id, { field, value }], true),
  /**
   * Add one cost line to a job, "Capacitor", 150 (`POST /api/jobs/:id/costs`). Manager or solo only
   * (a technician gets 403 `not_allowed`). description 1-80 characters, amount whole rupees above 0.
   * Answers a saved card; undone by `api.undo()`. Read the job again: cost and profit follow.
   * @param {number} id
   * @param {{ description: string, amount: number }} cost
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  addCost: (id, { description, amount }) => call("addCost", [id, { description, amount }], true),
  /**
   * Change one part's name or cost (`PATCH /api/jobs/:id/costs/:itemId`, at least one of the two). Manager
   * or solo only. The line gets a new id, so read the job again. Undone by `api.undo()`.
   * @param {number} id
   * @param {number} itemId a `cost_items` id
   * @param {{ description?: string, amount?: number }} change
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  editCost: (id, itemId, { description, amount }) =>
    call("editCost", [id, itemId, given({ description, amount })], true),
  /**
   * Remove one part's cost line (`DELETE /api/jobs/:id/costs/:itemId`). Undone by `api.undo()`.
   * @param {number} id
   * @param {number} itemId a `cost_items` id
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  removeCost: (id, itemId) => call("removeCost", [id, itemId], true),
  /**
   * Set the whole money received so far (`PATCH /api/jobs/:id`, field `received`): 0 is Pending, the
   * total is Paid, between is Part paid. Manager or solo only. Undone by `api.undo()`.
   * @param {number} id
   * @param {number} amount whole rupees, 0 to the total
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  setReceived: (id, amount) => call("editJob", [id, { field: "received", value: amount }], true),
  /**
   * Remove a job (`DELETE /api/jobs/:id`): a soft delete, taken back by `api.undo()`. Manager or
   * owner only: a technician's try comes back as a reply with `refused` set. The job then answers 404.
   * @param {number} id
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  removeJob: (id) => call("removeJob", [id], true),
  /**
   * Remove several jobs in one go (`POST /api/jobs/bulk-delete`): all or none, a soft delete. One `api.undo()` (with the
   * save's client id, `newestUndoId()`) brings every one back. Manager or owner only.
   * @param {number[]} ids
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  removeJobs: (ids) => call("removeJobs", [ids], true),
  /**
   * Give a job that is not done to a technician, or take it back (`userId` null)
   * (`POST /api/jobs/:id/assign`). Manager only: anyone else gets 403 `not_allowed`. A completed
   * job comes back as a reply with `refused` set; a user who is no technician of the shop is 400.
   * `card.job.assignee` is the new one. Undone by `api.undo()`.
   * @param {number} id
   * @param {number | null} userId a technician's id from `teamTechnicians()`
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  assignJob: (id, userId) => call("assignJob", [id, userId], true),
  /**
   * The shop's technicians, for the assign picker (`GET /api/team/technicians`). Manager only.
   * @returns {Promise<import("./types.js").Technician[]>}
   */
  teamTechnicians: () => call("teamTechnicians", []),
  /**
   * Change the customer's phone or place, from the job's page. Manager or solo only; a
   * technician's try comes back as a reply with `refused.code === "not_allowed"`.
   * @param {number} jobId any job of that customer
   * @param {{ field: "phone" | "place", value: string }} edit
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  editContact: (jobId, { field, value }) => call("editContact", [jobId, { field, value }], true),
  /**
   * @param {import("./types.js").SayRequest} request
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  say: ({ screen, source, text, audio, job_id, create, hold, in_cancel_window, lang, client_id }) =>
    call(
      "say",
      [{ screen, source, text, audio, job_id, create, hold, in_cancel_window, lang }],
      true,
      client_id,
    ),
  /**
   * Take back the newest save, or with `target` (the client_id of the save) that one, when nothing newer touched its job.
   * @param {string} [target]
   * @returns {Promise<import("./types.js").SayResponse>}
   */
  undo: (target) => call("undo", target ? [target] : [], true),
  /** @returns {Promise<import("./types.js").ManagerSummary | import("./types.js").SoloSummary>} */
  summary: () => call("summary", []),
  /** @returns {Promise<import("./types.js").HomeDay>} */
  homeDay: () => call("homeDay", []),
  /** @returns {Promise<import("./types.js").TechHome>} */
  meHome: () => call("meHome", []),
  /** @returns {Promise<import("./types.js").TechRequests>} */
  meRequests: () => call("meRequests", []),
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
  /** The Community tab: area, rates, offers, parts, asks, people. Shapes: features/community/types.ts. */
  community: () => call("community", []),
  /** What to do next (Insights card): `{ actions: [...] }`. */
  communityActions: () => call("communityActions", []),
  communityPerson: (userId) => call("communityPerson", [userId]),
  communityFree: (free) => call("communityFree", [{ free }]),
  communityPhone: (show) => call("communityPhone", [{ show }]),
  /** `{ kind: "job_offer" | "part_have" | "part_ask", text, price_text?, job_id? }` */
  communityPost: (post) => call("communityPost", [post]),
  /** Rejects with status 409 when someone took it first. */
  communityTake: (id) => call("communityTake", [id]),
  communityHave: (id) => call("communityHave", [id]),
  /**
   * The accounts: a month ("YYYY-MM", this India month by default). Not for a technician.
   * @param {{ month?: string, from?: string, to?: string }} [options] `from`/`to`: the days to total (the last six months when none)
   * @returns {Promise<import("./types.js").Hisaab>}
   */
  hisaab: ({ month, from, to } = {}) => call("hisaab", [given({ month, from, to })]),
  /** @returns {Promise<{ messages: import("./types.js").ChatMessage[] }>} oldest first */
  chat: () => call("chat", []),
  /**
   * A question to the accounts chat: typed or recorded. Saves the question and the answer.
   * @param {{ text?: string, audio?: Blob, client_id?: string }} request
   * @returns {Promise<import("./types.js").AskResponse>}
   */
  ask: ({ text, audio, client_id }) => call("ask", [given({ text, audio })], true, client_id),
  /**
   * What a recording says, as text for the Ask box. Nothing is asked or stored.
   * @param {{ audio: Blob }} request
   * @returns {Promise<{ text: string }>}
   */
  transcribe: ({ audio }) => call("transcribe", [{ audio }]),
  /** @returns {Promise<null>} */
  clearChat: () => call("clearChat", []),
  /** @returns {Promise<import("./types.js").CustomerPage>} */
  customer: (id) => call("customer", [id]),
  /** @returns {Promise<{ merged: true, into: number }>} */
  mergeCustomer: (id, { into }) => call("mergeCustomer", [id, { into }]),
  /**
   * The jobs as a PDF file: the same filters as `jobs(filters)`, so "Export these 12 jobs" sends
   * what is on screen. No filters: the whole shop. Not for a technician (403 not_allowed).
   * @param {import("./filters.js").JobFilters} [filters]
   * @returns {Promise<{ filename: string, blob: Blob }>}
   */
  /**
   * A spoken line as audio (POST /api/tts): the server's voice, for browsers whose own is silent.
   * @param {string} text at most 400 characters
   * @param {"en" | "hi" | "kn" | "bn" | "ta"} lang
   * @param {{ timeoutMs?: number }} [options]
   * @returns {Promise<Blob>}
   */
  tts: (text, lang, { timeoutMs } = {}) => call("tts", [text, lang], false, null, { timeoutMs }),
  exportJobs: async (filters) => {
    const file = await call("exportJobs", [cleanFilters(filters)]);
    return {
      filename: file.filename,
      blob:
        file.blob ??
        (file.table
          ? pdfTable(file.table.title, file.table.head, file.table.rows, PDF_WIDTHS, PDF_RIGHT)
          : new Blob([file.text ?? ""], { type: "text/csv;charset=utf-8" })),
    };
  },
  /**
   * Save a held sentence now. Safe to repeat. `outcome` is "saved", "drifted" (the job changed
   * meanwhile, nothing saved) or "gave_up" (the server dropped it); a 409 `in_progress` means
   * the server is saving it right now: ask again.
   * @returns {Promise<import("./types.js").HeldResult>}
   */
  commitHeld: (id) => call("commitHeld", [id]),
  /** Drop a held sentence. Safe to repeat. `outcome` is "cancelled" (or "saved" if it had been
   * saved already). @returns {Promise<import("./types.js").HeldResult>} */
  cancelHeld: (id) => call("cancelHeld", [id]),
  /** Keep a held sentence from the server's own sweep while the person edits it by voice: call now and every ~15 s.
   * @returns {Promise<{ status: string, sweep_after_ms?: number }>} */
  pauseHeld: (id) => call("pauseHeld", [id]),
  /**
   * "Try saying" sentences for a screen.
   * @param {"first_run" | "jobs" | "job" | "hisaab" | "ask"} screen
   * @returns {Promise<import("./types.js").Hints>}
   */
  hints: (screen) => call("hints", [screen]),
  /** The morning line. @returns {Promise<import("./types.js").Brief>} */
  brief: () => call("brief", []),
  /** The value strip. @returns {Promise<import("./types.js").TodayStrip>} */
  today: () => call("today", []),
  /** The spellings the shop taught the app. Not for a technician. */
  /** The worker's own profile. @returns {Promise<import("./types.js").Profile>} */
  profile: () => call("profile", []),
  /** Save the fields sent (name, address, profession, expertise, areas, photo); answers the profile. */
  saveProfile: (update) => call("saveProfile", [update]),
  words: () => call("words", []),
  /**
   * Forget one learned spelling. Not for a technician.
   * @param {{ entity: "customer" | "vehicle", id: number, alias: string }} word
   * @returns {Promise<{ ok: true }>}
   */
  deleteWord: ({ entity, id, alias }) => call("deleteWord", [{ entity, id, alias }]),
  /**
   * The bill or the reminder message for a job, ready to send. Not for a technician.
   * @param {number} jobId
   * @param {"bill" | "remind"} kind
   * @param {{ lang?: "hi" | "en" }} [options] "hi" makes the WhatsApp link carry the Hindi text
   * @returns {Promise<import("./types.js").BillMessage>}
   */
  bill: (jobId, kind, { lang } = {}) => call("bill", [jobId, kind, given({ lang })]),
  /** @returns {Promise<import("./types.js").SignupResponse>} */
  signup: ({ mobile, name }) => call("signup", [{ mobile, name }]),
  /** @returns {Promise<import("./types.js").LoginResponse>} */
  /**
   * @param {import("./types.js").SignupVerifyRequest} request
   * @returns {Promise<import("./types.js").LoginResponse>}
   */
  signupVerify: ({ mobile, otp, kind, team_code, trade, shop_name }) =>
    call("signupVerify", [given({ mobile, otp, kind, team_code, trade, shop_name })]),
};
