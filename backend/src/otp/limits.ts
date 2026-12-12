// What the OTP routes call to keep real SMS cheap and safe. None of it is lifted by LOGIN_LIMITS=off.
import type { Deps } from "../app.ts";
import { OTP_MAX_TRIES, OTP_RESEND_S, otpLimits } from "../config.ts";
import type { Db } from "../db.ts";
import { limiterOf, type Take } from "../routes/auth.ts";
import { istDay, istDayStartUtc } from "../time.ts";

export type OtpPurpose = "login" | "signup";
export type OtpRequest = {
  id: number;
  phone: string;
  purpose: OtpPurpose;
  provider: string;
  ref: string;
  ip: string | null;
  created_at: string;
  expires_at: string;
  attempts: number;
  used_at: string | null;
};

const DAY_COUNTER = "otp_all";
const TEN_MIN_MS = 600_000;
const HOUR_MS = 3_600_000;

/** Takes one of today's sends, in one statement: only while under the cap, so a burst cannot pass it. False: the cap is reached. */
export async function takeDailyCap(db: Db, now: Date, cap: number): Promise<boolean> {
  const rows = await db.query(
    `INSERT INTO usage (day, provider, count) VALUES ($1, $2, 1)
     ON CONFLICT (day, provider) DO UPDATE SET count = usage.count + 1 WHERE usage.count < $3
     RETURNING count`,
    [istDay(now), DAY_COUNTER, cap],
  );
  return rows.length > 0;
}

/** Gives a taken send back (the provider did not accept it). Pass the same `now` as the take. */
export async function giveBackDailyCap(db: Db, now: Date): Promise<void> {
  await db.query(
    "UPDATE usage SET count = greatest(count - 1, 0) WHERE day = $1 AND provider = $2",
    [istDay(now), DAY_COUNTER],
  );
}

/** A number's recorded sends in the last 10 minutes and in the India day (all purposes). */
export async function countSends(
  db: Db,
  phone: string,
  now: Date,
): Promise<{ last10Min: number; today: number }> {
  const [r] = await db.query<{ a: number; b: number }>(
    `SELECT count(*) FILTER (WHERE created_at > $2) AS a, count(*) AS b
       FROM otp_request WHERE phone = $1 AND created_at >= $3`,
    [
      phone,
      new Date(now.getTime() - TEN_MIN_MS).toISOString(),
      istDayStartUtc(istDay(now)).toISOString(),
    ],
  );
  return { last10Min: r?.a ?? 0, today: r?.b ?? 0 };
}

/** Whether a number may be sent another code: null, or the refusal (10 minutes: 429 slow_down with Retry-After;
 * the day: 429 otp_cap). */
export async function checkNumberSends(
  db: Db,
  phone: string,
  now: Date,
  env: Deps["env"],
): Promise<null | { code: "slow_down"; retryAfterS: number } | { code: "otp_cap" }> {
  const lim = otpLimits(env);
  const c = await countSends(db, phone, now);
  if (c.today >= lim.perPhoneDay) return { code: "otp_cap" };
  if (c.last10Min >= lim.perPhone10Min) {
    const [o] = await db.query<{ t: string }>(
      "SELECT min(created_at) AS t FROM otp_request WHERE phone = $1 AND created_at > $2",
      [phone, new Date(now.getTime() - TEN_MIN_MS).toISOString()],
    );
    const left = o?.t ? new Date(o.t).getTime() + TEN_MIN_MS - now.getTime() : TEN_MIN_MS;
    return { code: "slow_down", retryAfterS: Math.max(1, Math.ceil(left / 1000)) };
  }
  return null;
}

const ipLimiters = new WeakMap<Deps, Take>();
/** Sends per address per hour (OTP_PER_IP_HOUR), in memory, one limiter per app; LOGIN_LIMITS does not lift it.
 * Call it as `take(ip, reply)`; it throws 429 slow_down and returns a function that gives the slot back. */
export function ipSendLimiter(deps: Deps): Take {
  let take = ipLimiters.get(deps);
  if (!take) {
    take = limiterOf(deps.now, [otpLimits(deps.env).perIpHour, HOUR_MS]);
    ipLimiters.set(deps, take);
  }
  return take;
}

/** An unused request for this number and purpose younger than the resend time and not yet expired, else null. */
export async function findOpenRequest(
  db: Db,
  phone: string,
  purpose: OtpPurpose,
  now: Date,
): Promise<OtpRequest | null> {
  const rows = await db.query<OtpRequest>(
    `SELECT * FROM otp_request WHERE phone = $1 AND purpose = $2 AND used_at IS NULL
        AND created_at > $3 AND expires_at > $4 ORDER BY id DESC LIMIT 1`,
    [
      phone,
      purpose,
      new Date(now.getTime() - OTP_RESEND_S * 1000).toISOString(),
      now.toISOString(),
    ],
  );
  return rows[0] ?? null;
}

/** Seconds from now to a request's expiry, at least 1 (for an `expires_in_s` reply). */
export const secondsLeft = (r: OtpRequest, now: Date): number =>
  Math.max(1, Math.ceil((new Date(r.expires_at).getTime() - now.getTime()) / 1000));

export async function recordRequest(
  db: Db,
  r: {
    phone: string;
    purpose: OtpPurpose;
    provider: string;
    ref: string;
    ip: string | null;
    now: Date;
    expiresInS: number;
  },
): Promise<OtpRequest> {
  const rows = await db.query<OtpRequest>(
    `INSERT INTO otp_request (phone, purpose, provider, ref, ip, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      r.phone,
      r.purpose,
      r.provider,
      r.ref,
      r.ip,
      r.now.toISOString(),
      new Date(r.now.getTime() + r.expiresInS * 1000).toISOString(),
    ],
  );
  return rows[0] as OtpRequest;
}

/** Counts a try, atomically: false when the request has had OTP_MAX_TRIES or is used (it is spent). */
export async function takeTry(db: Db, id: number): Promise<boolean> {
  const rows = await db.query(
    `UPDATE otp_request SET attempts = attempts + 1
      WHERE id = $1 AND attempts < $2 AND used_at IS NULL RETURNING id`,
    [id, OTP_MAX_TRIES],
  );
  return rows.length > 0;
}

/** Gives a try back (the provider could not be asked). */
export async function giveTryBack(db: Db, id: number): Promise<void> {
  await db.query("UPDATE otp_request SET attempts = greatest(attempts - 1, 0) WHERE id = $1", [id]);
}

/** Marks a request used. True only for the one call that did it, so two verifies at once make one account. */
export async function markUsed(db: Db, id: number, now: Date): Promise<boolean> {
  const rows = await db.query(
    "UPDATE otp_request SET used_at = $2 WHERE id = $1 AND used_at IS NULL RETURNING id",
    [id, now.toISOString()],
  );
  return rows.length > 0;
}

/** The newest request for a number and purpose, unless it is used (null: nothing to verify). The caller checks
 * `expires_at`. An older unused one is never returned: a newer send replaced it. */
export async function newestUnused(
  db: Db,
  phone: string,
  purpose: OtpPurpose,
): Promise<OtpRequest | null> {
  const rows = await db.query<OtpRequest>(
    "SELECT * FROM otp_request WHERE phone = $1 AND purpose = $2 ORDER BY id DESC LIMIT 1",
    [phone, purpose],
  );
  const r = rows[0];
  return r && r.used_at === null ? r : null;
}
