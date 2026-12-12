// Sign-up, P1 item 9 (specs 6, design 8, screens J3 to J5). No SMS: the first call answers a test OTP that the app
// shows, and the second checks it and makes the user: a solo shop of one, or a technician of the team whose code
// was typed. A team is joined only by its code, never by a mobile number, since the OTP is pretend.
import { randomInt } from "node:crypto";
import { TRADES } from "@kaamkosh/shared/trades";
import type {
  LoginResponse,
  SignupRequest,
  SignupResponse,
  SignupVerifyRequest,
} from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import {
  FEATURES,
  LIMITS,
  PUBLISHED_PHONES,
  SIGNUP_OTP_DIGITS,
  SIGNUP_OTP_MS,
  showOtp,
} from "../config.ts";
import { ApiException, badRequest, notFound, otpExpired } from "../errors.ts";
import { otpProviderOf } from "../otp/provider.ts";
import { newTeamCode } from "../teamCode.ts";
import {
  authCeiling,
  type DayCaps,
  limiterOf,
  loginLimit,
  normaliseMobile,
  openSession,
  sameCode,
  sendRealOtp,
  type Take,
  takeAll,
  triesLimiter,
  verifyRealOtp,
} from "./auth.ts";

const MAX_NAME_CHARS = 40;
const MAX_SHOP_CHARS = 60;
const hasControl = (t: string) => [...t].some((c) => /\p{Cc}/u.test(c));
const DEVANAGARI = /[ऀ-ॿ]/;

const MAX_WRONG_PER_OTP = 10; // wrong tries on one sign-up OTP, then it is used up (a new /api/signup makes another)
const MAX_TRACKED_OTPS = 10_000;

const taken = () => new ApiException(409, "mobile_taken");

/** Upper case, with spaces and hyphens removed. */
function normaliseTeamCode(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function registerSignup(
  app: FastifyInstance,
  deps: Deps,
  { dayAddress, dayAll }: DayCaps,
): void {
  const { db, now } = deps;
  // The sign-ups waiting for their verify step are rows of signup_pending, so a restart or a second instance
  // does not lose them. The limiters below are in memory (one instance, plan decision 21): a restart resets them.
  const off = (take: Take) => loginLimit(deps.env, take);
  const takeSignup = off(triesLimiter(now));
  const takeVerify = off(triesLimiter(now));
  const signupAddress = off(limiterOf(now, LIMITS.signupAddress));
  const signupAll = off(limiterOf(now, LIMITS.signupAll));
  const verifyAddress = off(limiterOf(now, LIMITS.addressWrong));
  // codeAddress is not lifted by LOGIN_LIMITS=off: a team code is a shop's key, so guesses stay capped per address
  // on a public deploy. The global codeAll is lifted, or a few addresses could lock every technician out.
  const codeAddress = limiterOf(now, LIMITS.teamCodeAddress);
  const codeAll = off(limiterOf(now, LIMITS.teamCodeAll));
  // Wrong tries per number and OTP, in memory like the limiters. Not lifted by LOGIN_LIMITS=off: it caps the
  // 10^6 guesses of one OTP from any number of addresses.
  const wrongTries = new Map<string, { otp: string; count: number }>();

  const gate = async () => {
    if (!FEATURES.includes("signup")) throw notFound();
  };
  const phoneTaken = async (mobile: string) =>
    (await db.query('SELECT 1 FROM "user" WHERE phone = $1', [mobile])).length > 0;

  app.post("/api/signup", { onRequest: gate }, async (req, reply) => {
    authCeiling(deps)(req.ip, reply);
    const body = req.body as Partial<SignupRequest> | null;
    if (!body || typeof body.name !== "string" || typeof body.mobile !== "string")
      throw badRequest();
    const name = body.name.trim().replace(/\s+/g, " ");
    const mobile = normaliseMobile(body.mobile);
    if (!name || [...name].length > MAX_NAME_CHARS || !mobile) throw badRequest();
    // Every call counts: each one makes a new OTP. Counted per address and in all too, before the number is
    // looked up, so a taken number (409) cannot be tested faster than the limits allow.
    const giveSignup = takeAll(reply, [
      [dayAll, "all"],
      [dayAddress, req.ip],
      [signupAll, "all"],
      [signupAddress, req.ip],
      [takeSignup, `${mobile}|${req.ip}`],
    ]);
    // Never hand out a new OTP for a number that has an account: that would open someone else's account.
    if (await phoneTaken(mobile)) throw taken();
    const provider = otpProviderOf(deps);
    // A published number keeps its fixed code and never reaches the provider (it has an account, so this is a guard).
    if (provider && PUBLISHED_PHONES.has(mobile)) throw taken();
    let sentBy: Awaited<ReturnType<typeof sendRealOtp>> | null = null;
    if (provider) {
      try {
        sentBy = await sendRealOtp(deps, provider, req, reply, mobile, "signup");
      } catch (err) {
        // No code went out (provider refused, a limit, the cap): the sign-up allowance is not used up either.
        if (err instanceof ApiException && (err.status === 503 || err.status === 429)) giveSignup();
        throw err;
      }
    }
    const at = now();
    await db.query("DELETE FROM signup_pending WHERE created_at <= $1", [
      new Date(at.getTime() - SIGNUP_OTP_MS).toISOString(),
    ]);
    // Under a real provider this value is never shown or accepted (the column is NOT NULL, and an older revision of
    // the app reading it must fail closed); the code is checked by the provider.
    const otp = String(randomInt(10 ** SIGNUP_OTP_DIGITS)).padStart(SIGNUP_OTP_DIGITS, "0");
    // a new sign-up for the number replaces the old one
    await db.query(
      `INSERT INTO signup_pending (mobile, name, otp, created_at) VALUES ($1, $2, $3, $4)
       ON CONFLICT (mobile) DO UPDATE SET name = $2, otp = $3, created_at = $4`,
      [mobile, name, otp, at.toISOString()],
    );
    if (sentBy) {
      req.log.info({ mobile_last4: mobile.slice(-4) }, "sign-up code sent by SMS");
      return sentBy satisfies SignupResponse;
    }
    // No SMS is wired, so the code is in the reply and the app shows it ("pretend OTP"); the person types it on the
    // next step, and it is the code they log in with later. SHOW_OTP=false keeps it out of the reply (it is never logged).
    req.log.info({ mobile_last4: mobile.slice(-4) }, "sign-up OTP issued");
    const res: SignupResponse =
      showOtp(deps.env) && deps.env.SIGNUP_OTP_IN_REPLY !== "false" ? { otp } : { sent: true };
    return res;
  });

  app.post("/api/signup/verify", { onRequest: gate }, async (req, reply) => {
    authCeiling(deps)(req.ip, reply);
    const body = req.body as Partial<SignupVerifyRequest> | null;
    if (
      !body ||
      typeof body.mobile !== "string" ||
      typeof body.otp !== "string" ||
      (body.kind !== "solo" && body.kind !== "team") ||
      (body.team_code != null && typeof body.team_code !== "string") ||
      (body.shop_name != null && typeof body.shop_name !== "string") ||
      (body.trade !== undefined && !TRADES.some((t) => t.id === body.trade))
    )
      throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    // "Team" with a code joins that team; "team" with none starts a new one and its person is the manager
    // (specs 6: the person who starts a team is its manager).
    const code = body.kind === "team" ? normaliseTeamCode(body.team_code ?? "") : "";
    const joins = code !== "";
    const startsTeam = body.kind === "team" && !joins;
    // shop_name names a NEW shop only: ignored (not even checked) when joining. Role is never read from the body.
    let shopName: string | null = null;
    if (!joins && body.shop_name != null) {
      shopName = body.shop_name.trim();
      if (!shopName || [...shopName].length > MAX_SHOP_CHARS || hasControl(shopName))
        throw badRequest();
    }
    // A wrong team code keeps its try counted on every limiter, so codes cannot be guessed faster than OTPs,
    // nor across numbers from one address or many.
    const provider = otpProviderOf(deps);
    const viaSms = provider !== null && mobile !== null && !PUBLISHED_PHONES.has(mobile);
    // Under a real provider the request's own try cap (5) is the per-number limit, so takeVerify is not taken.
    const giveBack = takeAll(reply, [
      [verifyAddress, req.ip],
      ...(viaSms ? [] : ([[takeVerify, `${mobile ?? "?"}|${req.ip}`]] as [Take, string][])),
      ...(joins
        ? ([
            [codeAll, "all"],
            [codeAddress, req.ip],
          ] as [Take, string][])
        : []),
    ]);
    const wait = mobile
      ? (
          await db.query<{ name: string; otp: string; created_at: string }>(
            "SELECT name, otp, created_at FROM signup_pending WHERE mobile = $1",
            [mobile],
          )
        )[0]
      : undefined;
    // At the cap every verify fails, right or wrong. Checked here, before any await, so verifies already past the
    // SELECT cannot restart the count.
    const capped =
      mobile &&
      wait &&
      wrongTries.get(mobile)?.otp === wait.otp &&
      (wrongTries.get(mobile)?.count ?? 0) >= MAX_WRONG_PER_OTP;
    if (viaSms) {
      // A real provider: the pending row's own value is never accepted; the provider checks the code against the
      // newest unused sign-up request. The team code is looked up after the code is right (a wrong code never
      // learns whether a team exists); the code is then spent, so a wrong team code needs a new code.
      if (!wait || now().getTime() - new Date(wait.created_at).getTime() >= SIGNUP_OTP_MS)
        throw otpExpired();
      await verifyRealOtp(deps, provider, mobile, "signup", body.otp.trim());
    } else {
      if (
        !mobile ||
        !wait ||
        capped ||
        now().getTime() - new Date(wait.created_at).getTime() >= SIGNUP_OTP_MS ||
        !sameCode(wait.otp, body.otp.trim())
      ) {
        if (mobile && wait && !PUBLISHED_PHONES.has(mobile)) {
          const seen = wrongTries.get(mobile);
          const entry = seen?.otp === wait.otp ? seen : { otp: wait.otp, count: 0 };
          entry.count++;
          if (entry.count >= MAX_WRONG_PER_OTP) {
            wrongTries.set(mobile, entry);
            await db.query("DELETE FROM signup_pending WHERE mobile = $1 AND otp = $2", [
              mobile,
              wait.otp,
            ]);
          } else {
            if (!seen && wrongTries.size >= MAX_TRACKED_OTPS) {
              const first = wrongTries.keys().next().value;
              if (first !== undefined) wrongTries.delete(first);
            }
            wrongTries.set(mobile, entry);
          }
        }
        throw new ApiException(401, "bad_login");
      }
    }
    if (!mobile || !wait) throw new ApiException(401, "bad_login");
    wrongTries.delete(mobile);
    let teamShop: number | null = null;
    if (joins) {
      const rows = await db.query<{ id: number }>(
        "SELECT id FROM shop WHERE team_code = $1 AND kind = 'team'",
        [code],
      );
      // A wrong code keeps its try counted, so codes cannot be guessed faster than OTPs.
      teamShop = rows[0]?.id ?? null;
      if (teamShop === null) throw new ApiException(404, "bad_team_code");
    }
    const spoken = DEVANAGARI.test(wait.name) ? wait.name : null;
    let userId: number;
    try {
      userId = await db.tx(teamShop, async (q) => {
        if ((await q.query('SELECT 1 FROM "user" WHERE phone = $1', [mobile])).length)
          throw taken();
        // A new shop, named after its person (gap decision D5): a shop of one, or a team with a fresh join code.
        let shopId = teamShop;
        if (shopId === null) {
          let teamCode: string | null = null;
          if (startsTeam) {
            teamCode = newTeamCode();
            while (
              (await q.query("SELECT 1 FROM shop WHERE team_code = $1", [teamCode])).length > 0
            )
              teamCode = newTeamCode();
          }
          shopId = (
            await q.query<{ id: number }>(
              "INSERT INTO shop (name, kind, trade, team_code) VALUES ($1, $2, $3, $4) RETURNING id",
              [
                shopName ?? wait.name,
                startsTeam ? "team" : "solo",
                body.trade ?? "general",
                teamCode,
              ],
            )
          )[0]?.id as number;
        }
        const rows = await q.query<{ id: number }>(
          `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [
            shopId,
            wait.name,
            spoken,
            mobile,
            viaSms ? null : wait.otp,
            teamShop !== null ? "technician" : startsTeam ? "manager" : "solo",
          ],
        );
        // The OTP is used up with the account, or not at all: a failed verify can be tried again.
        // No row back means another verify (or the cap) used it first.
        const used = await q.query(
          "DELETE FROM signup_pending WHERE mobile = $1 AND otp = $2 RETURNING 1",
          [mobile, wait.otp],
        );
        if (!used.length) throw new ApiException(401, "bad_login");
        return rows[0]?.id as number;
      });
    } catch (err) {
      // Two verifies of one number at once: the phone's unique index refuses the second.
      if ((err as { code?: string }).code === "23505") throw taken();
      throw err;
    }
    giveBack();
    const res: LoginResponse = await openSession(deps, userId);
    return res;
  });
}
