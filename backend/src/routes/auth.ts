// kn, bn, ta: draft, needs native review.
// Login, me, logout, and the token hook every other route uses (design section 9).

import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Line } from "@kaamkosh/shared/strings";
import { TRADES } from "@kaamkosh/shared/trades";
import type { Feature, LoginRequest, LoginResponse, Me } from "@kaamkosh/shared/types";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import {
  dailyCaps,
  FEATURES,
  LIMITS,
  LOGIN_TRIES,
  LOGIN_WINDOW_MS,
  OTP_RESEND_S,
  otpLimits,
  PUBLISHED_PHONES,
  SESSION_MAX_DAYS,
  SIGNUP_OTP_DIGITS,
  showOtp,
} from "../config.ts";
import {
  ApiException,
  badRequest,
  noSession,
  notFound,
  otpCap,
  otpExpired,
  otpFailed,
} from "../errors.ts";
import { modeFor } from "../mode.ts";
import {
  checkNumberSends,
  findOpenRequest,
  giveBackDailyCap,
  giveTryBack,
  ipSendLimiter,
  markUsed,
  newestUnused,
  type OtpPurpose,
  recordRequest,
  secondsLeft,
  takeDailyCap,
  takeTry,
} from "../otp/limits.ts";
import { type OtpProvider, otpProviderOf } from "../otp/provider.ts";

export type Role = "manager" | "technician" | "solo";
export type Auth = { sessionId: string; userId: number; shopId: number; role: Role; name?: string };

declare module "fastify" {
  interface FastifyRequest {
    auth: Auth;
  }
}

/** Ten digits, after removing spaces and hyphens and one leading +91 or 0. Otherwise null. */
export function normaliseMobile(raw: string): string | null {
  let s = raw.replace(/[\s-]/g, "");
  if (s.startsWith("+91")) s = s.slice(3);
  else if (s.startsWith("0")) s = s.slice(1);
  return /^\d{10}$/.test(s) ? s : null;
}

/** sha256 of a session token, in hex: what a hashed session row holds as its id. */
export const sessionIdOf = (token: string) => createHash("sha256").update(token).digest("hex");

/** Whether two codes are equal, compared in constant time over their SHA-256 digests (so the lengths need not match). */
export function sameCode(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

const LAST_SEEN_EVERY_MS = 60_000;
const MAX_TRACKED_TRIES = 10_000;

type UserRow = {
  id: number;
  name: string;
  name_hi: string;
  role: Role;
  otp: string | null;
  shop_id: number;
  shop_name: string;
  shop_kind: "solo" | "team";
  team_code: string | null;
  phone: string | null;
  trade: string;
  photo: string | null;
};

const USER_SELECT = `SELECT u.id, u.name, coalesce(u.name_spoken, u.name) AS name_hi, u.role, u.otp, u.shop_id, s.name AS shop_name, s.kind AS shop_kind,
                            s.team_code, u.phone, s.trade, u.photo
                       FROM "user" u JOIN shop s ON s.id = u.shop_id`;

/** Hisaab and the chat are for a solo worker and a manager only (403 for a technician), so a technician is not told they exist. */
const NOT_FOR_TECHNICIAN: Feature[] = ["hisaab", "chat"];

const tradeOf = (id: string) => TRADES.find((t) => t.id === id) ?? TRADES[2];
/** "9000000001" as "+91 90000 00001". */
function phoneLabel(phone: string | null): string | null {
  const d = (phone ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : null;
}
function subtitleOf(trade: string, role: Role): Line {
  const t = tradeOf(trade).label;
  const r: Line =
    role === "solo"
      ? {
          en: "works alone",
          hi: "अकेले काम करते हैं",
          kn: "ಒಬ್ಬರೇ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ",
          bn: "একা কাজ করেন",
          ta: "தனியாக வேலை செய்கிறார்",
        }
      : role === "manager"
        ? { en: "manager", hi: "मैनेजर", kn: "ಮ್ಯಾನೇಜರ್", bn: "ম্যানেজার", ta: "மேனேஜர்" }
        : {
            en: "technician",
            hi: "टेक्नीशियन",
            kn: "ಟೆಕ್ನಿಷಿಯನ್",
            bn: "টেকনিশিয়ান",
            ta: "டெக்னீஷியன்",
          };
  return {
    en: `${t.en} · ${r.en}`,
    hi: `${t.hi} · ${r.hi}`,
    kn: `${t.kn} · ${r.kn}`,
    bn: `${t.bn} · ${r.bn}`,
    ta: `${t.ta} · ${r.ta}`,
  };
}

async function meOf(deps: Deps, u: UserRow): Promise<Me> {
  const owner = u.role === "manager" && u.shop_kind === "team";
  return {
    user: {
      id: u.id,
      name: u.name,
      name_hi: u.name_hi,
      role: u.role,
      shop_name: u.shop_name,
      phone_label: phoneLabel(u.phone),
      subtitle: subtitleOf(u.trade, u.role),
      trade: { id: u.trade, label: tradeOf(u.trade).label },
      photo: u.photo,
    },
    shop: {
      id: u.shop_id,
      name: u.shop_name,
      kind: u.shop_kind,
      team_code: owner ? u.team_code : null,
    },
    mode: await modeFor(deps, u),
    features:
      u.role === "technician" ? FEATURES.filter((f) => !NOT_FOR_TECHNICIAN.includes(f)) : FEATURES,
  };
}

/** A new session for a user, answered as login answers it. Used by login and by sign-up. */
export async function openSession(deps: Deps, userId: number): Promise<LoginResponse> {
  const user = (await deps.db.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [userId]))[0];
  if (!user) throw noSession();
  const token = randomBytes(32).toString("base64url");
  const at = deps.now().toISOString();
  // Only the hash is stored (hashed = true); the raw token goes to the client alone.
  await deps.db.query(
    "INSERT INTO session (id, user_id, created_at, last_seen_at, hashed) VALUES ($1, $2, $3, $3, true)",
    [sessionIdOf(token), user.id, at],
  );
  return { ...(await meOf(deps, user)), token };
}

export type Take = (key: string, reply: FastifyReply) => () => void;

const slowDown = (reply: FastifyReply, ms: number) => {
  void reply.header("Retry-After", String(Math.max(1, Math.ceil(ms / 1000))));
  return new ApiException(429, "slow_down");
};

/** Tries per key, in memory: one over `tries` in a window answers 429. One instance runs (plan decision 21), so
 * the count is whole. `take` returns a function that gives the slot back after a right try. A count still in its
 * window is never forgotten: when `cap` keys are counting, a new key is refused (429) until one expires. */
export function triesLimiter(
  now: () => Date,
  tries = LOGIN_TRIES,
  windowMs = LOGIN_WINDOW_MS,
  cap = MAX_TRACKED_TRIES,
): Take {
  const counts = new Map<string, { start: number; count: number }>();
  return function take(key, reply) {
    const t = now().getTime();
    for (const [k, v] of counts) if (t - v.start >= windowMs) counts.delete(k);
    let entry = counts.get(key);
    if (entry && entry.count >= tries) throw slowDown(reply, entry.start + windowMs - t);
    if (!entry) {
      // Keys are in insertion order, so the first one expires first.
      const first = counts.values().next().value;
      if (first && counts.size >= cap) throw slowDown(reply, first.start + windowMs - t);
      entry = { start: t, count: 0 };
      counts.set(key, entry);
    }
    // The slot is taken before any await, so a burst of parallel tries cannot all see a count of zero.
    entry.count++;
    const taken = entry;
    return () => {
      taken.count--;
      if (taken.count <= 0 && counts.get(key) === taken) counts.delete(key);
    };
  };
}

/** Takes a slot from each limiter in turn; when one refuses, the slots already taken are given back. */
export function takeAll(reply: FastifyReply, takes: [Take, string][]): () => void {
  const back: (() => void)[] = [];
  try {
    for (const [take, key] of takes) back.push(take(key, reply));
  } catch (err) {
    for (const b of back) b();
    throw err;
  }
  return () => {
    for (const b of back) b();
  };
}

/** LOGIN_LIMITS=off (the public link): login and sign-up never refuse; the API limits guard the keys instead; team-code guesses stay capped per address. */
export const loginLimit = (env: Deps["env"], take: Take): Take =>
  env.LOGIN_LIMITS === "off" ? () => () => {} : take;

/** A limiter from a [tries, window] pair of LIMITS. */
export const limiterOf = (now: () => Date, [tries, windowMs]: readonly [number, number]) =>
  triesLimiter(now, tries, windowMs);

const authCeilings = new WeakMap<Deps, Take>();
/** One generous per-address ceiling for /api/login, /api/login/otp and /api/signup*, shared by auth and sign-up.
 * LOGIN_LIMITS=off does not lift it: with the short-window limits off it is the only limit those paths have. */
export function authCeiling(deps: Deps): Take {
  let take = authCeilings.get(deps);
  if (!take) {
    take = limiterOf(deps.now, LIMITS.authAddress);
    authCeilings.set(deps, take);
  }
  return take;
}

export type AuthHook = (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
export type AuthOf = (token: string) => Promise<Auth | null>;

export type DayCaps = { dayAddress: Take; dayAll: Take };

/** A solo shop of one, and its user, in one transaction, with no data; returns the user's id. The phone's unique
 * index lets one of two first logins win (the other throws code 23505). `otp` is the account's stored code: the
 * demo's pretend one, or null under a real provider (a stored code is never accepted there). */
export async function createSoloAccount(
  deps: Deps,
  mobile: string,
  otp: string | null,
): Promise<number> {
  let userId = 0;
  await deps.db.tx(null, async (q) => {
    const shop = (
      await q.query<{ id: number }>(
        "INSERT INTO shop (name, kind, team_code) VALUES ('My shop', 'solo', NULL) RETURNING id",
      )
    )[0]?.id as number;
    userId = (
      await q.query<{ id: number }>(
        `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role) VALUES ($1, 'New user', NULL, $2, $3, 'solo') RETURNING id`,
        [shop, mobile, otp],
      )
    )[0]?.id as number;
  });
  return userId;
}

export type OtpSent = { sent: true; resend_after_s: number; expires_in_s: number };

/** Sends a code under a real provider for a login or a sign-up (the caller has passed authCeiling and has ruled out
 * published numbers). An open request younger than the resend time is answered as sent with nothing new sent and no
 * counter taken. Otherwise: per address, per number, the daily cap, then the provider; a provider that does not
 * accept the send gives the cap and the address slot back and saves nothing. */
export async function sendRealOtp(
  deps: Deps,
  provider: OtpProvider,
  req: FastifyRequest,
  reply: FastifyReply,
  mobile: string,
  purpose: OtpPurpose,
): Promise<OtpSent> {
  // One send per number at a time: the request row is written after the provider answers, so without this a burst
  // (a double tap) would all see no open request and no count, and send. One instance runs (plan decision 21).
  let flights = inFlight.get(deps);
  if (!flights) {
    flights = new Map();
    inFlight.set(deps, flights);
  }
  const busy = flights.get(mobile);
  if (busy) {
    if (busy.purpose === purpose) return busy.promise;
    void reply.header("Retry-After", String(OTP_RESEND_S));
    throw new ApiException(429, "slow_down");
  }
  const promise = sendOnce(deps, provider, req, reply, mobile, purpose);
  flights.set(mobile, { purpose, promise });
  try {
    return await promise;
  } finally {
    flights.delete(mobile);
  }
}

const inFlight = new WeakMap<
  Deps,
  Map<string, { purpose: OtpPurpose; promise: Promise<OtpSent> }>
>();

async function sendOnce(
  deps: Deps,
  provider: OtpProvider,
  req: FastifyRequest,
  reply: FastifyReply,
  mobile: string,
  purpose: OtpPurpose,
): Promise<OtpSent> {
  const { db } = deps;
  const at = deps.now();
  const open = await findOpenRequest(db, mobile, purpose, at);
  if (open)
    return { sent: true, resend_after_s: OTP_RESEND_S, expires_in_s: secondsLeft(open, at) };
  const giveIp = ipSendLimiter(deps)(req.ip, reply);
  const refuse = await checkNumberSends(db, mobile, at, deps.env);
  if (refuse) {
    giveIp();
    if (refuse.code === "otp_cap") throw otpCap();
    void reply.header("Retry-After", String(refuse.retryAfterS));
    throw new ApiException(429, "slow_down");
  }
  if (!(await takeDailyCap(db, at, otpLimits(deps.env).dailyCap))) {
    giveIp();
    throw otpCap();
  }
  const sent = await provider.send(mobile);
  if (!sent.ok) {
    await giveBackDailyCap(db, at);
    giveIp();
    if (sent.reason === "wait") {
      void reply.header("Retry-After", String(OTP_RESEND_S));
      throw new ApiException(429, "slow_down");
    }
    throw sent.reason === "limited" ? otpCap() : otpFailed();
  }
  try {
    await recordRequest(db, {
      phone: mobile,
      purpose,
      provider: provider.name,
      ref: sent.ref,
      ip: req.ip,
      now: at,
      expiresInS: sent.expiresInS,
    });
  } catch (err) {
    await giveBackDailyCap(db, at);
    giveIp();
    throw err;
  }
  req.log.info({ mobile_last4: mobile.slice(-4), purpose }, "OTP sent by SMS");
  return { sent: true, resend_after_s: OTP_RESEND_S, expires_in_s: sent.expiresInS };
}

/** Checks a typed code against the newest unused request of a number: counts the try first, asks the provider, and on
 * "ok" marks the request used (true for one caller only). Throws otp_expired (none, past expiry, spent, or the
 * provider says expired), bad_login (wrong) or otp_failed (provider down; the try is given back). */
export async function verifyRealOtp(
  deps: Deps,
  provider: OtpProvider,
  mobile: string,
  purpose: OtpPurpose,
  code: string,
): Promise<void> {
  const { db } = deps;
  const at = deps.now();
  const r = await newestUnused(db, mobile, purpose);
  if (!r || new Date(r.expires_at).getTime() <= at.getTime()) throw otpExpired();
  if (!(await takeTry(db, r.id))) throw otpExpired();
  const verdict = await provider.verify(r.ref, code);
  if (verdict === "failed") {
    await giveTryBack(db, r.id);
    throw otpFailed();
  }
  if (verdict === "wrong") throw new ApiException(401, "bad_login");
  if (verdict === "expired") throw otpExpired();
  if (!(await markUsed(db, r.id, at))) throw otpExpired();
}

export function registerAuth(
  app: FastifyInstance,
  deps: Deps,
): { authHook: AuthHook; authOf: AuthOf; daySignup: DayCaps } {
  const { db, now } = deps;
  app.decorateRequest("auth", null as never); // set by the token hook
  const take = loginLimit(deps.env, triesLimiter(now));
  // Taken only when the OTP hint is hidden (SHOW_OTP hidden): the 6-digit OTP must not be guessable without end then.
  // Not lifted by LOGIN_LIMITS=off (its short-window limits are off; this cap and the daily sign-up caps stay on).
  // With the OTP shown to anyone, the cap stops no guessing and only lets an attacker lock a real account, so it is off.
  // Published demo numbers are exempt in all cases where it is taken (/api/login).
  const takeNumber = limiterOf(now, LIMITS.numberWrong);
  // Daily sign-up ceilings that LOGIN_LIMITS=off does not lift: accounts and rows are not free, and a script would
  // otherwise mint accounts (each with fresh quotas) without end. Generous for judges behind one shared address.
  // Shared by /api/signup and by the account made from the login screen.
  const caps = dailyCaps(deps.env);
  const daySignup: DayCaps = {
    dayAddress: limiterOf(now, [caps.signupAddressDay, 86_400_000]),
    dayAll: limiterOf(now, [caps.signupAllDay, 86_400_000]),
  };
  const takeAddress = loginLimit(deps.env, limiterOf(now, LIMITS.addressWrong));

  /** The signed-in user behind a session token, or null. Also used where no Authorization header can be sent (a WebSocket). */
  const authOf = async (token: string): Promise<Auth | null> => {
    const rows = await db.query<{
      id: string;
      user_id: number;
      shop_id: number;
      role: Role;
      name: string;
      last_seen_at: string;
      created_at: string;
    }>(
      // Two separate branches, never "id IN (hash, token)": a stolen hash presented as the token must not match a
      // hashed row. A row without the flag is an old one (or one the old revision made) whose id is the raw token.
      `SELECT s.id, s.user_id, s.last_seen_at, s.created_at, u.shop_id, u.role, u.name
         FROM session s JOIN "user" u ON u.id = s.user_id
        WHERE (s.id = $1 AND s.hashed) OR (s.id = $2 AND NOT s.hashed)`,
      [sessionIdOf(token), token],
    );
    const row = rows[0];
    if (!row) return null;
    const at = now();
    if (at.getTime() - new Date(row.created_at).getTime() > SESSION_MAX_DAYS * 86_400_000) {
      await db.query("DELETE FROM session WHERE id = $1", [row.id]);
      return null;
    }
    if (at.getTime() - new Date(row.last_seen_at).getTime() > LAST_SEEN_EVERY_MS) {
      await db.query("UPDATE session SET last_seen_at = $2 WHERE id = $1", [
        row.id,
        at.toISOString(),
      ]);
    }
    return {
      sessionId: row.id,
      userId: row.user_id,
      shopId: row.shop_id,
      role: row.role,
      name: row.name,
    };
  };

  const authHook: AuthHook = async (req) => {
    const header = req.headers.authorization;
    const match = typeof header === "string" ? /^Bearer (\S+)$/.exec(header) : null;
    const auth = match?.[1] ? await authOf(match[1]) : null;
    if (!auth) throw noSession();
    req.auth = auth;
  };

  // No SMS exists, so the OTP is shown on the login screen: the person types the code they are shown. It is the
  // account's own code (a signed-up person's, or a seeded one), so what is typed is still checked by /api/login.
  // SHOW_OTP=false switches the hint off.
  const takeHint = loginLimit(deps.env, triesLimiter(now, 600, 60 * 60_000));
  /** A sample member of Community (a made-up demo person) has no login by any path: answered as an unknown number. */
  const isSample = async (mobile: string) =>
    (
      await db.query(
        `SELECT 1 FROM "user" u JOIN community_member m ON m.user_id = u.id WHERE u.phone = $1 AND m.sample`,
        [mobile],
      )
    ).length > 0;
  app.post("/api/login/otp", async (req, reply) => {
    authCeiling(deps)(req.ip, reply);
    const body = req.body as { mobile?: unknown } | null;
    if (typeof body?.mobile !== "string") throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    if (!mobile) throw badRequest();
    takeHint(req.ip, reply);
    if (await isSample(mobile)) throw notFound();
    // Under a real provider the code goes by SMS and no account is made here (it is made by the verify). A published
    // number never reaches the provider: it keeps its fixed code, which the screen never asks for.
    const provider = otpProviderOf(deps);
    if (provider) {
      if (PUBLISHED_PHONES.has(mobile)) throw notFound();
      if (
        !FEATURES.includes("signup") &&
        (await db.query('SELECT 1 FROM "user" WHERE phone = $1', [mobile])).length === 0
      )
        throw notFound();
      return sendRealOtp(deps, provider, req, reply, mobile, "login");
    }
    if (!showOtp(deps.env)) throw notFound();
    const user = (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0];
    if (user && user.otp !== null) {
      // An account made from this screen that nobody has logged in to yet (the first look was lost on the way) is
      // still new: the screen logs it in as it would have.
      const fresh =
        user.name === "New user" &&
        (await db.query("SELECT 1 FROM session WHERE user_id = $1 LIMIT 1", [user.id])).length ===
          0;
      return {
        otp: user.otp,
        name: user.name,
        role: user.role,
        ...(fresh ? { created: true } : {}),
      };
    }
    if (user || !FEATURES.includes("signup")) throw notFound();
    // Same daily ceilings as /api/signup, whatever LOGIN_LIMITS says (over: 429 slow_down, as sign-up answers).
    takeAll(reply, [
      [daySignup.dayAll, "all"],
      [daySignup.dayAddress, req.ip],
    ]);
    // A new number typed on the login screen: a solo shop of one, with a pretend OTP kept on the account, so the
    // next login finds the same code. The name is a placeholder the person can change on their profile.
    const otp = String(randomInt(10 ** SIGNUP_OTP_DIGITS)).padStart(SIGNUP_OTP_DIGITS, "0");
    try {
      await createSoloAccount(deps, mobile, otp);
    } catch (err) {
      // Two first looks at one number at once: the phone's unique index refuses the second, which reads the first's.
      if ((err as { code?: string }).code !== "23505") throw err;
      const again = (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0];
      if (again?.otp) return { otp: again.otp, name: again.name, role: again.role };
      throw err;
    }
    req.log.info({ mobile_last4: mobile.slice(-4) }, "account made from the login screen");
    return { otp, name: "New user", role: "solo" as Role, created: true };
  });

  app.post("/api/login", async (req, reply) => {
    authCeiling(deps)(req.ip, reply);
    const body = req.body as Partial<LoginRequest> | null;
    if (!body || typeof body.mobile !== "string" || typeof body.otp !== "string")
      throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    if (mobile && (await isSample(mobile))) throw new ApiException(401, "bad_login");
    const provider = otpProviderOf(deps);
    if (provider && mobile && !PUBLISHED_PHONES.has(mobile)) {
      // A real provider: a stored user.otp is never accepted here. The request's own try cap (5) bounds guesses, so
      // only the per-address wrong-try limit is taken on top (a right try gives its slot back).
      const giveBackAddress = takeAll(reply, [[takeAddress, req.ip]]);
      const existing = (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0];
      if (!existing && !FEATURES.includes("signup")) throw new ApiException(401, "bad_login");
      // A number with no account gets one after the code, under the same daily ceilings as the screen's account
      // today. Taken before the provider is asked (it marks a right code used, so a refusal after it would waste the
      // SMS) and given back when the verify does not end in an account.
      const giveSignup = existing
        ? () => {}
        : takeAll(reply, [
            [daySignup.dayAll, "all"],
            [daySignup.dayAddress, req.ip],
          ]);
      try {
        await verifyRealOtp(deps, provider, mobile, "login", body.otp.trim());
      } catch (err) {
        giveSignup();
        throw err;
      }
      giveBackAddress();
      let userId = existing?.id;
      let created = false;
      if (userId === undefined) {
        try {
          userId = await createSoloAccount(deps, mobile, null);
          created = true;
          req.log.info({ mobile_last4: mobile.slice(-4) }, "account made after an SMS code");
        } catch (err) {
          // Two verifies of one number at once: the unique index refuses the second, which reads the first's.
          if ((err as { code?: string }).code !== "23505") throw err;
          userId = (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0]?.id;
          if (userId === undefined) throw err;
        }
      }
      const session = await openSession(deps, userId);
      return created ? { ...session, created: true as const } : session;
    }
    // Wrong tries count per (number, address), per address and per number whatever the address. A number that is
    // no number is one key per address, so junk cannot fill the counters; the per-number count is taken only for a
    // number that has an account, so junk numbers cannot fill its table either.
    const giveBack = takeAll(reply, [
      [takeAddress, req.ip],
      [take, `${mobile ?? "?"}|${req.ip}`],
    ]);
    const user = mobile
      ? (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0]
      : undefined;
    let giveBackAll = giveBack;
    if (user && mobile && !showOtp(deps.env) && !PUBLISHED_PHONES.has(mobile)) {
      let backNumber: () => void;
      try {
        backNumber = takeNumber(mobile, reply);
      } catch (err) {
        giveBack();
        throw err;
      }
      giveBackAll = () => {
        giveBack();
        backNumber();
      };
    }
    if (!user || user.otp === null || !sameCode(user.otp, body.otp.trim()))
      throw new ApiException(401, "bad_login");
    // A right try gives its slots back: only wrong tries count (plan decision 4).
    giveBackAll();
    return openSession(deps, user.id);
  });

  app.get("/api/me", { onRequest: authHook }, async (req) => {
    const user = (await db.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [req.auth.userId]))[0];
    if (!user) throw noSession();
    return meOf(deps, user);
  });

  app.post("/api/logout", { onRequest: authHook }, async (req, reply) => {
    await db.query("DELETE FROM session WHERE id = $1", [req.auth.sessionId]);
    return reply.code(204).send();
  });

  return { authHook, authOf, daySignup };
}
