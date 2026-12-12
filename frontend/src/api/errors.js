// The one error every call of the seam rejects with.

/** HTTP status of each error code, as the real API answers. `network` has no status. */
export const STATUS_OF = {
  bad_request: 400,
  no_session: 401,
  bad_login: 401,
  otp_expired: 401,
  not_allowed: 403,
  not_found: 404,
  bad_team_code: 404,
  in_progress: 409,
  mobile_taken: 409,
  too_large: 413,
  slow_down: 429,
  otp_cap: 429,
  server_error: 500,
  otp_failed: 503,
  network: 0,
};

export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 when the request never reached a server
   * @param {import("./types.js").ErrorCode} code
   * @param {{ retryAfter?: number | null, unreachable?: boolean }} [extra] seconds to wait, when the server said so;
   *   unreachable: a 5xx that no API of ours wrote (a proxy's page)
   */
  constructor(status, code, extra = {}) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = extra.retryAfter ?? null;
    this.unreachable = extra.unreachable === true;
  }
}

/** Build an ApiError from its code alone. */
export function apiError(code, extra) {
  return new ApiError(STATUS_OF[code] ?? 500, code, extra);
}

/** Anything thrown becomes an ApiError: a stray exception reads as a server error. */
export function toApiError(error) {
  if (error instanceof ApiError) return error;
  return apiError("server_error");
}

/**
 * The words key for a read that failed and has nothing to show: no network, a server fault, a missing page, else the
 * general line. Shared by every "could not load" line so they all say the same thing for the same failure.
 */
export function loadFailedKey(error) {
  if (error?.code === "network" || error?.unreachable === true) return "err.cantReach";
  if (error?.code === "not_found" || error?.status === 404) return "err.notFound";
  if (typeof error?.status === "number" && error.status >= 500) return "err.serverSide";
  return "err.notLoaded";
}
