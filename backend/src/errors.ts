import type { ApiError } from "@kaamkosh/shared/types";

export type ErrorCode = ApiError["error"];

/** A failure that answers with a status and `{ error: code }`. Anything else is a 500. */
export class ApiException extends Error {
  status: number;
  code: ErrorCode;
  constructor(status: number, code: ErrorCode) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export const badRequest = () => new ApiException(400, "bad_request");

/** Every text a request carries passes here: Postgres text and jsonb refuse a NUL byte, which would be a 500. */
export function textOk(s: string): string {
  if (s.includes("\u0000")) throw badRequest();
  return s;
}
export const noSession = () => new ApiException(401, "no_session");
export const notAllowed = () => new ApiException(403, "not_allowed");
export const notFound = () => new ApiException(404, "not_found");
export const otpExpired = () => new ApiException(401, "otp_expired");
export const otpCap = () => new ApiException(429, "otp_cap");
export const otpFailed = () => new ApiException(503, "otp_failed");
