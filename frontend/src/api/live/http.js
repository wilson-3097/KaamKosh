// One HTTP request to the real API, and its failure as the seam's ApiError.
// The paths are relative (`/api/...`): nginx, or Vite's dev proxy, serves the API on this origin.

import { ApiError, STATUS_OF } from "../errors.js";

// Voice plus the model can be slow, so the wait is long. The voice loop has its own shorter one.
const TIMEOUT_MS = 60 * 1000;

/** `Retry-After` as whole seconds (the API sends seconds; a proxy may send a date), or null. */
function retryAfterOf(response) {
  const raw = response.headers?.get?.("Retry-After");
  if (raw === null || raw === undefined || raw === "") return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, Math.ceil(seconds));
  const at = Date.parse(raw);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

const NOT_JSON = Symbol("not json");

/** The body as JSON; null when it is empty, NOT_JSON when it is something else. */
async function bodyOf(response) {
  let text;
  try {
    text = await response.text();
  } catch {
    return NOT_JSON;
  }
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return NOT_JSON;
  }
}

/**
 * The error of an answer that is not a success. The code is the body's `error`; an answer with
 * no known code (a proxy's 502 page while the API restarts) is a server error, so it may be
 * sent again. The status is always the response's own.
 */
async function errorOf(response) {
  const body = await bodyOf(response);
  const said = body !== NOT_JSON && body !== null && typeof body === "object" ? body.error : null;
  const known = typeof said === "string" && said !== "network" && Object.hasOwn(STATUS_OF, said);
  // A recording over the size limit is refused by the web server itself, with its own body.
  const code = known ? said : response.status === 413 ? "too_large" : "server_error";
  // A 5xx with no JSON body is the web server or dev proxy answering for an API that is not there (dead port,
  // restarting): still a retryable server error, but the person's words are "can't reach the server".
  const unreachable =
    response.status >= 500 && !(body !== NOT_JSON && body !== null && typeof body === "object");
  return new ApiError(response.status, code, {
    retryAfter: retryAfterOf(response),
    unreachable,
  });
}

/**
 * Send one request and give back the response of a success. Anything else is thrown as the
 * seam's ApiError. A 204 or 304 comes back as `null`.
 */
async function exchange(method, path, { token, json, form, timeoutMs, accept }) {
  const headers = { Accept: accept };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (form !== undefined) {
    body = form;
  } else if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }

  const abort = typeof AbortController === "function" ? new AbortController() : null;
  const wait = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : TIMEOUT_MS;
  const timer = abort ? setTimeout(() => abort.abort(), wait) : null;
  try {
    let response;
    try {
      response = await fetch(path, { method, headers, body, signal: abort?.signal });
    } catch {
      // Offline, DNS, the connection dropped, or the long wait above ran out.
      throw new ApiError(0, "network");
    }
    if (response.status === 204 || response.status === 304) return null;
    if (!response.ok) throw await errorOf(response);
    // The body is read before the timer is cleared: a stalled body is a network failure too.
    return { response, body: await readBody(response, accept) };
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function readBody(response, accept) {
  if (accept === "application/pdf" || accept.startsWith("audio/")) {
    try {
      return await response.blob();
    } catch {
      throw new ApiError(0, "network");
    }
  }
  if (accept === "text/csv") {
    try {
      return await response.text();
    } catch {
      throw new ApiError(0, "network");
    }
  }
  return bodyOf(response);
}

/**
 * @param {"GET" | "POST" | "PATCH" | "DELETE"} method
 * @param {string} path starts with "/api/"
 * @param {{ token?: string | null, json?: unknown, form?: FormData, timeoutMs?: number }} [options]
 *   `token`: sent as the Bearer token when set. `json`: a JSON body. `form`: a multipart body;
 *   the browser writes its Content-Type (with the boundary), so none is set here. `timeoutMs`:
 *   how long to wait before the request is given up as a network failure (60 s when not said).
 * @returns {Promise<unknown>} the answer's JSON, or null when it has no body (204, 304)
 */
export async function request(method, path, { token = null, json, form, timeoutMs } = {}) {
  const sent = await exchange(method, path, {
    token,
    json,
    form,
    timeoutMs,
    accept: "application/json",
  });
  if (sent === null) return null;
  // A success that is not JSON is not the API (a proxy's page): say so, do not hand it on.
  if (sent.body === NOT_JSON) throw new ApiError(502, "server_error");
  return sent.body;
}

/** The file name of a `Content-Disposition: attachment; filename="x.csv"` header, or null. */
function filenameOf(response) {
  const raw = response.headers?.get?.("Content-Disposition");
  if (!raw) return null;
  const quoted = /filename\*?=(?:UTF-8'')?"([^"]+)"/i.exec(raw);
  const bare = /filename\*?=(?:UTF-8'')?([^;\s]+)/i.exec(raw);
  const name = (quoted?.[1] ?? bare?.[1] ?? "").trim();
  if (!name) return null;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/**
 * A text answer (the CSV export). Same headers, timeout and error mapping as `request`, with
 * `Accept: text/csv`.
 * @param {"GET"} method
 * @param {string} path starts with "/api/"
 * @param {{ token?: string | null, timeoutMs?: number }} [options]
 * @returns {Promise<{ text: string, filename: string | null }>}
 */
export async function requestText(method, path, { token = null, timeoutMs } = {}) {
  const sent = await exchange(method, path, { token, timeoutMs, accept: "text/csv" });
  if (sent === null) return { text: "", filename: null };
  return { text: sent.body, filename: filenameOf(sent.response) };
}

/**
 * A file answer (the PDF export, a spoken line's audio). Same headers, timeout and error mapping as `request`,
 * with `Accept: application/pdf` unless `accept` says otherwise (an `audio/*` type).
 * @param {"GET" | "POST"} method
 * @param {string} path starts with "/api/"
 * @param {{ token?: string | null, timeoutMs?: number, json?: unknown, accept?: string }} [options]
 * @returns {Promise<{ blob: Blob | null, filename: string | null }>}
 */
export async function requestFile(
  method,
  path,
  { token = null, timeoutMs, json, accept = "application/pdf" } = {},
) {
  const sent = await exchange(method, path, { token, json, timeoutMs, accept });
  if (sent === null) return { blob: null, filename: null };
  return { blob: sent.body, filename: filenameOf(sent.response) };
}
