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
  return new ApiError(response.status, known ? said : "server_error", {
    retryAfter: retryAfterOf(response),
  });
}

/**
 * @param {"GET" | "POST" | "PATCH"} method
 * @param {string} path starts with "/api/"
 * @param {{ token?: string | null, json?: unknown, form?: FormData, timeoutMs?: number }} [options]
 *   `token`: sent as the Bearer token when set. `json`: a JSON body. `form`: a multipart body;
 *   the browser writes its Content-Type (with the boundary), so none is set here. `timeoutMs`:
 *   how long to wait before the request is given up as a network failure (60 s when not said).
 * @returns {Promise<unknown>} the answer's JSON, or null when it has no body (204, 304)
 */
export async function request(method, path, { token = null, json, form, timeoutMs } = {}) {
  const headers = { Accept: "application/json" };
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
    const data = await bodyOf(response);
    // A success that is not JSON is not the API (a proxy's page): say so, do not hand it on.
    if (data === NOT_JSON) throw new ApiError(502, "server_error");
    return data;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
