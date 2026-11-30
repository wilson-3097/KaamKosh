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
import { dailyCaps, FEATURES, LIMITS, SIGNUP_OTP_DIGITS, SIGNUP_OTP_MS } from "../config.ts";
import { ApiException, badRequest, notFound } from "../errors.ts";
import { newTeamCode } from "../teamCode.ts";
import {
  limiterOf,
  loginLimit,
  normaliseMobile,
  openSession,
  type Take,
  takeAll,
  triesLimiter,
} from "./auth.ts";

const MAX_NAME_CHARS = 40;
const DEVANAGARI = /[ऀ-ॿ]/;

const taken = () => new ApiException(409, "mobile_taken");

/** Upper case, with spaces and hyphens removed. */
function normaliseTeamCode(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function registerSignup(app: FastifyInstance, deps: Deps): void {
  const { db, now } = deps;
  // The sign-ups waiting for their verify step are rows of signup_pending, so a restart or a second instance
  // does not lose them. The limiters below are in memory (one instance, plan decision 21): a restart resets them.
  const off = (take: Take) => loginLimit(deps.env, take);
  const takeSignup = off(triesLimiter(now));
  const takeVerify = off(triesLimiter(now));
  const signupAddress = off(limiterOf(now, LIMITS.signupAddress));
  const signupAll = off(limiterOf(now, LIMITS.signupAll));
  const verifyAddress = off(limiterOf(now, LIMITS.addressWrong));
  const codeAddress = off(limiterOf(now, LIMITS.teamCodeAddress));
  const codeAll = off(limiterOf(now, LIMITS.teamCodeAll));
  // Daily ceilings that LOGIN_LIMITS=off does not lift: accounts and rows are not free, and a script would otherwise
  // mint accounts (each with fresh quotas) without end. Generous for judges behind one shared address.
  const caps = dailyCaps(deps.env);
  const dayAddress = limiterOf(now, [caps.signupAddressDay, 86_400_000]);
  const dayAll = limiterOf(now, [caps.signupAllDay, 86_400_000]);

  const gate = async () => {
    if (!FEATURES.includes("signup")) throw notFound();
  };
  const phoneTaken = async (mobile: string) =>
    (await db.query('SELECT 1 FROM "user" WHERE phone = $1', [mobile])).length > 0;

  app.post("/api/signup", { onRequest: gate }, async (req, reply) => {
    const body = req.body as Partial<SignupRequest> | null;
    if (!body || typeof body.name !== "string" || typeof body.mobile !== "string")
      throw badRequest();
    const name = body.name.trim().replace(/\s+/g, " ");
    const mobile = normaliseMobile(body.mobile);
    if (!name || [...name].length > MAX_NAME_CHARS || !mobile) throw badRequest();
    // Every call counts: each one makes a new OTP. Counted per address and in all too, before the number is
    // looked up, so a taken number (409) cannot be tested faster than the limits allow.
    takeAll(reply, [
      [dayAll, "all"],
      [dayAddress, req.ip],
      [signupAll, "all"],
      [signupAddress, req.ip],
      [takeSignup, `${mobile}|${req.ip}`],
    ]);
    // Never hand out a new OTP for a number that has an account: that would open someone else's account.
    if (await phoneTaken(mobile)) throw taken();
    const at = now();
    await db.query("DELETE FROM signup_pending WHERE created_at <= $1", [
      new Date(at.getTime() - SIGNUP_OTP_MS).toISOString(),
    ]);
    const otp = String(randomInt(10 ** SIGNUP_OTP_DIGITS)).padStart(SIGNUP_OTP_DIGITS, "0");
    // a new sign-up for the number replaces the old one
    await db.query(
      `INSERT INTO signup_pending (mobile, name, otp, created_at) VALUES ($1, $2, $3, $4)
       ON CONFLICT (mobile) DO UPDATE SET name = $2, otp = $3, created_at = $4`,
      [mobile, name, otp, at.toISOString()],
    );
    // No SMS is wired, so the code is in the reply and the app shows it ("pretend OTP"); the person types it on the
    // next step, and it is the code they log in with later. SHOW_OTP=false sends it to the server log alone.
    req.log.info({ signup_otp: otp, mobile_last4: mobile.slice(-4) }, "sign-up OTP issued");
    const res: SignupResponse =
      deps.env.SHOW_OTP !== "false" && deps.env.SIGNUP_OTP_IN_REPLY !== "false"
        ? { otp }
        : { sent: true };
    return res;
  });

  app.post("/api/signup/verify", { onRequest: gate }, async (req, reply) => {
    const body = req.body as Partial<SignupVerifyRequest> | null;
    if (
      !body ||
      typeof body.mobile !== "string" ||
      typeof body.otp !== "string" ||
      (body.kind !== "solo" && body.kind !== "team") ||
      (body.team_code != null && typeof body.team_code !== "string") ||
      (body.trade !== undefined && !TRADES.some((t) => t.id === body.trade))
    )
      throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    // "Team" with a code joins that team; "team" with none starts a new one and its person is the manager
    // (specs 6: the person who starts a team is its manager).
    const code = body.kind === "team" ? normaliseTeamCode(body.team_code ?? "") : "";
    const joins = code !== "";
    const startsTeam = body.kind === "team" && !joins;
    // A wrong team code keeps its try counted on every limiter, so codes cannot be guessed faster than OTPs,
    // nor across numbers from one address or many.
    const giveBack = takeAll(reply, [
      [verifyAddress, req.ip],
      [takeVerify, `${mobile ?? "?"}|${req.ip}`],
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
    if (
      !mobile ||
      !wait ||
      now().getTime() - new Date(wait.created_at).getTime() >= SIGNUP_OTP_MS ||
      wait.otp !== body.otp.trim()
    )
      throw new ApiException(401, "bad_login");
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
              [wait.name, startsTeam ? "team" : "solo", body.trade ?? "general", teamCode],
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
            wait.otp,
            teamShop !== null ? "technician" : startsTeam ? "manager" : "solo",
          ],
        );
        // The OTP is used up with the account, or not at all: a failed verify can be tried again.
        await q.query("DELETE FROM signup_pending WHERE mobile = $1", [mobile]);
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
