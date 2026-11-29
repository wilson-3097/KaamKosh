// The live adapter: the same contract as the mock's, answered by the real API over HTTP.
// Methods, paths and bodies: docs/frontend-integration-notes.md section 1.

import { apiError, toApiError } from "../errors.js";
import { request, requestText } from "./http.js";
import {
  decisionBody,
  normalizeAsk,
  normalizeChat,
  normalizeCustomer,
  normalizeHealth,
  normalizeHeld,
  normalizeHisaab,
  normalizeJobDetail,
  normalizeJobs,
  normalizeMe,
  normalizeMyWork,
  normalizePassport,
  normalizeSay,
  normalizeSummary,
} from "./normalize.js";

const part = (value) => encodeURIComponent(String(value));

// Whether the session is a service centre's. The API's saved card does not say, and its heading
// depends on it; every session starts with `me`, a login or a sign-up, which do say.
let team = false;

function session(answer) {
  const me = normalizeMe(answer);
  team = me?.shop?.kind === "team";
  return me;
}

const said = (answer) => normalizeSay(answer, { team });

/** The file name the API reads the clip's type from. */
function clipName(blob) {
  const type = String(blob?.type ?? "").toLowerCase();
  if (type.includes("mp4") || type.includes("m4a")) return "speech.mp4";
  if (type.includes("wav")) return "speech.wav";
  return "speech.webm";
}

/** The multipart body of /api/say. A field the API would refuse as null or false is left out. */
function sayForm(
  clientId,
  { screen, source, text, audio, job_id, create, lang, hold, in_cancel_window },
) {
  const form = new FormData();
  form.append("client_id", clientId);
  form.append("screen", screen);
  form.append("source", source);
  // Exactly one of the two: a recorded clip wins over any text beside it.
  if (audio) {
    form.append("audio", audio, clipName(audio));
    // the language the clip is spoken in: the server's speech service listens for it
    if (lang) form.append("lang", lang);
  } else if (text !== undefined && text !== null) form.append("text", text);
  if (job_id !== null && job_id !== undefined) form.append("job_id", String(job_id));
  if (create === true) form.append("create", "true");
  if (in_cancel_window === true) form.append("in_cancel_window", "true");
  if (hold === true) form.append("hold", "true");
  return form;
}

/** The multipart body of a recorded question to /api/ask. */
function askForm(clientId, audio) {
  const form = new FormData();
  form.append("client_id", clientId);
  form.append("audio", audio, clipName(audio));
  return form;
}

/** An id for the chat call made on behalf of a say: a client_id belongs to one route. */
const askId = (clientId) => `${String(clientId).slice(0, 60)}-ask`;

/**
 * The line shown when the chat will not answer a question. The say's own reply is "Answering in
 * the chat.", and the app has no chat screen, so the wording is the app's.
 */
export const NO_ANSWER_HERE = {
  hi: "यह सवाल अभी यहाँ नहीं देखा जा सकता।",
  en: "This question cannot be answered here yet.",
  kn: "ಈ ಪ್ರಶ್ನೆಗೆ ಇಲ್ಲಿ ಇನ್ನೂ ಉತ್ತರಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ.",
  bn: "এই প্রশ্নের উত্তর এখানে এখনও দেওয়া যায় না।",
  ta: "இந்தக் கேள்விக்கு இங்கே இன்னும் பதில் சொல்ல முடியாது.",
};

// A failure of the chat call that sending the say again can mend, or that ends the session. It
// is passed on, so the voice loop shows no network with Retry, or signs out. Retry is safe: the
// say replays its answer by client_id and the question goes out again under the same derived id.
const PASSED_ON = new Set(["network", "server_error", "in_progress", "slow_down", "no_session"]);

/**
 * An accounts question said on the Jobs mic comes back as an `open_chat` card. There is no chat
 * screen, so the question is asked here and its answer shown as a plain message. When the chat
 * refuses the question for good (a technician: not_allowed; not_found; bad_request), or answers
 * nothing, the app's own line is shown instead.
 */
async function answerFromChat(response, token, clientId) {
  const plain = { ...response, card: null, reply: NO_ANSWER_HERE };
  let answer;
  try {
    answer = await request("POST", "/api/ask", {
      token,
      json: { client_id: askId(clientId), text: response.card.text },
    });
  } catch (thrown) {
    const error = toApiError(thrown);
    if (PASSED_ON.has(error.code)) throw error;
    return plain;
  }
  if (!answer?.reply) return plain;
  return { ...plain, reply: answer.reply, mode: answer.mode ?? response.mode };
}

/** Leave out what was not given, so a blank team code or trade is not sent as a field. */
function given(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") out[key] = value;
  }
  return out;
}

const CALLS = {
  health: async () => normalizeHealth(await request("GET", "/api/health")),
  login: async (_ctx, body) =>
    session(
      await request("POST", "/api/login", { json: { mobile: body?.mobile, otp: body?.otp } }),
    ),
  me: async ({ token, timeoutMs }) =>
    session(await request("GET", "/api/me", { token, timeoutMs })),
  logout: async ({ token }) => {
    // 204 with no body.
    await request("POST", "/api/logout", { token });
    return null;
  },
  jobs: async ({ token }) => normalizeJobs(await request("GET", "/api/jobs", { token })),
  job: async ({ token }, id) =>
    normalizeJobDetail(await request("GET", `/api/jobs/${part(id)}`, { token })),
  editJob: async ({ token, clientId }, id, edit) =>
    said(
      await request("PATCH", `/api/jobs/${part(id)}`, {
        token,
        json: { client_id: clientId, field: edit?.field, value: edit?.value },
      }),
    ),
  say: async ({ token, clientId }, payload) => {
    const response = await request("POST", "/api/say", {
      token,
      form: sayForm(clientId, payload ?? {}),
    });
    if (response?.card?.kind === "open_chat") return answerFromChat(response, token, clientId);
    return said(response);
  },
  undo: async ({ token, clientId }) =>
    said(await request("POST", "/api/undo", { token, json: { client_id: clientId } })),
  summary: async ({ token }) => normalizeSummary(await request("GET", "/api/summary", { token })),
  confirmAll: async ({ token, clientId }) =>
    said(await request("POST", "/api/jobs/confirm", { token, json: { client_id: clientId } })),
  confirmJob: async ({ token, clientId }, id) =>
    said(
      await request("POST", `/api/jobs/${part(id)}/confirm`, {
        token,
        json: { client_id: clientId },
      }),
    ),
  markPaid: async ({ token, clientId }, id) =>
    said(
      await request("POST", `/api/jobs/${part(id)}/payment`, {
        token,
        json: { client_id: clientId },
      }),
    ),
  decide: async ({ token, clientId }, updateId, answer) =>
    said(
      await request("POST", `/api/updates/${part(updateId)}/decision`, {
        token,
        json: { client_id: clientId, ...decisionBody(answer) },
      }),
    ),
  myWork: async ({ token }) => normalizeMyWork(await request("GET", "/api/me/work", { token })),
  // Public: the page behind a shared link is opened by people who are not signed in.
  passport: async (_ctx, passportToken) =>
    normalizePassport(await request("GET", `/api/passport/${part(passportToken)}`)),
  hisaab: async ({ token }, options) => {
    const month = options?.month;
    const path = month ? `/api/hisaab?month=${part(month)}` : "/api/hisaab";
    return normalizeHisaab(await request("GET", path, { token }));
  },
  chat: async ({ token }) => normalizeChat(await request("GET", "/api/ask", { token })),
  ask: async ({ token, clientId }, body) => {
    const audio = body?.audio;
    const answer = audio
      ? await request("POST", "/api/ask", { token, form: askForm(clientId, audio) })
      : await request("POST", "/api/ask", {
          token,
          json: { client_id: clientId, text: body?.text },
        });
    return normalizeAsk(answer);
  },
  clearChat: async ({ token }) => {
    // 204 with no body.
    await request("DELETE", "/api/ask", { token });
    return null;
  },
  customer: async ({ token }, id) =>
    normalizeCustomer(await request("GET", `/api/customers/${part(id)}`, { token })),
  mergeCustomer: async ({ token }, id, body) => {
    const into = Number(body?.into);
    await request("POST", `/api/customers/${part(id)}/merge`, { token, json: { into } });
    return { merged: true, into };
  },
  exportJobs: async ({ token }) => {
    const { text, filename } = await requestText("GET", "/api/jobs/export.csv", { token });
    return {
      filename: filename ?? "kaamkosh-jobs.csv",
      blob: new Blob([text], { type: "text/csv;charset=utf-8" }),
    };
  },
  commitHeld: async ({ token }, heldId) =>
    normalizeHeld(await request("POST", `/api/held/${part(heldId)}/commit`, { token }), { team }),
  cancelHeld: async ({ token }, heldId) =>
    normalizeHeld(await request("POST", `/api/held/${part(heldId)}/cancel`, { token }), { team }),
  signup: async (_ctx, body) =>
    request("POST", "/api/signup", { json: { name: body?.name, mobile: body?.mobile } }),
  signupVerify: async (_ctx, body) =>
    session(
      await request("POST", "/api/signup/verify", {
        json: {
          mobile: body?.mobile,
          otp: body?.otp,
          kind: body?.kind,
          ...given({ team_code: body?.team_code, trade: body?.trade }),
        },
      }),
    ),
};

/**
 * @param {string} name the call (`api.<name>`)
 * @param {{ token: string|null, args: unknown[], clientId?: string, timeoutMs?: number }} request
 */
export async function liveAdapter(name, { token = null, args = [], clientId, timeoutMs } = {}) {
  const run = CALLS[name];
  if (!run) throw apiError("not_found");
  return run({ token, clientId, timeoutMs }, ...args);
}
