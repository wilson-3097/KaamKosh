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
export const noSession = () => new ApiException(401, "no_session");
export const notFound = () => new ApiException(404, "not_found");
