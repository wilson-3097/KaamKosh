// A failure of the login tried after an old OTP that says nothing about the OTP: shown as itself.
const PASSING = new Set(["network", "server_error", "slow_down", "in_progress"]);

/**
 * Where a login ends: a job or customer link it was asked from (router state `from`), else `fallback`, the
 * person's landing page. Any other page (Profile, Insights) is not worth going back to.
 */
export function afterLogin(state, fallback = "/jobs") {
  const from = state?.from;
  return typeof from === "string" && /^\/(jobs|customers)\/\d/.test(from) ? from : fallback;
}

/** The words for a failed call on a start screen: a string key of src/strings/errors.js. */
export function errorKey(error) {
  if (error?.code === "bad_login") return "start.wrongOtp";
  if (error?.code === "slow_down") return "start.slowDown";
  if (error?.code === "mobile_taken") return "start.taken";
  if (error?.code === "bad_team_code") return "start.wrongTeamCode";
  // The start screens send a number, an OTP and a name: of those only the number can be malformed.
  if (error?.code === "bad_request") return "start.badNumber";
  if (error?.code === "network") return "reply.network";
  return "start.tryAgain";
}

/**
 * The same, as `{ key, vars }` for `t(key, vars)`. A 429 that says how long to wait (the server
 * sends up to an hour) names the minutes; without that, or under a minute, it is "a minute".
 */
export function errorWords(error) {
  const key = errorKey(error);
  const seconds = Number(error?.retryAfter);
  if (key === "start.slowDown" && seconds > 60) {
    return { key: "start.slowDownMinutes", vars: { n: Math.ceil(seconds / 60) } };
  }
  return { key };
}

/**
 * The team code as the server reads it (backend/src/routes/signup.ts normaliseTeamCode): upper
 * case, with every space and hyphen removed. "ab-12 cd" is "AB12CD"; only spaces is no code.
 */
export function normaliseTeamCode(raw) {
  return String(raw ?? "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
}

/**
 * The last sign-up step: open the account and the session in one call. `bad_login` here is never a
 * wrong OTP (the digits were checked a step before): the OTP is too old or replaced, or an earlier
 * attempt did open the account and its answer was lost. A login with the same number and OTP tells
 * the two apart. Resolves `{ ok: true, response }` (a session to adopt) or `{ ok: false, words }`.
 */
export async function verifySignup(api, form) {
  try {
    return { ok: true, response: await api.signupVerify(form) };
  } catch (failure) {
    if (failure?.code !== "bad_login") return { ok: false, words: errorWords(failure) };
    try {
      return { ok: true, response: await api.login({ mobile: form.mobile, otp: form.otp }) };
    } catch (again) {
      if (PASSING.has(again?.code)) return { ok: false, words: errorWords(again) };
      return { ok: false, words: { key: "start.otpExpired" } };
    }
  }
}
