// The one error every call of the seam rejects with.

/** HTTP status of each error code, as the real API answers. `network` has no status. */
export const STATUS_OF = {
  bad_request: 400,
  no_session: 401,
  bad_login: 401,
  not_allowed: 403,
  not_found: 404,
  bad_team_code: 404,
  in_progress: 409,
  mobile_taken: 409,
  too_large: 413,
  slow_down: 429,
  server_error: 500,
  network: 0,
};

export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 when the request never reached a server
   * @param {import("./types.js").ErrorCode} code
   * @param {{ retryAfter?: number | null }} [extra] seconds to wait, when the server said so
   */
  constructor(status, code, extra = {}) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = extra.retryAfter ?? null;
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
