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
import { FEATURES, SIGNUP_OTP_MS } from "../config.ts";
import { ApiException, badRequest, notFound } from "../errors.ts";
import { normaliseMobile, openSession, triesLimiter } from "./auth.ts";

const MAX_NAME_CHARS = 40;
const MAX_PENDING = 10_000;
const DEVANAGARI = /[ऀ-ॿ]/;

const taken = () => new ApiException(409, "mobile_taken");

/** Upper case, with spaces and hyphens removed. */
export function normaliseTeamCode(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function registerSignup(app: FastifyInstance, deps: Deps): void {
  const { db, now } = deps;
  // shortcut: sign-ups waiting for their verify step live in memory (one instance, plan decision 21); a restart
  // drops them and the person starts again. Move them to a table if the API ever runs on more than one instance.
  const pending = new Map<string, { name: string; otp: string; start: number }>();
  const takeSignup = triesLimiter(now);
  const takeVerify = triesLimiter(now);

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
    // Every call counts: each one makes a new OTP.
    takeSignup(`${mobile}|${req.ip}`, reply);
    // Never hand out a new OTP for a number that has an account: that would open someone else's account.
    if (await phoneTaken(mobile)) throw taken();
    const t = now().getTime();
    for (const [k, v] of pending) if (t - v.start >= SIGNUP_OTP_MS) pending.delete(k);
    if (pending.size >= MAX_PENDING) pending.delete(pending.keys().next().value as string);
    const otp = String(randomInt(10_000)).padStart(4, "0");
    pending.delete(mobile); // a new sign-up for the number replaces the old one and moves it to the back
    pending.set(mobile, { name, otp, start: t });
    const res: SignupResponse = { otp };
    return res;
  });

  app.post("/api/signup/verify", { onRequest: gate }, async (req, reply) => {
    const body = req.body as Partial<SignupVerifyRequest> | null;
    if (
      !body ||
      typeof body.mobile !== "string" ||
      typeof body.otp !== "string" ||
      (body.kind !== "solo" && body.kind !== "team") ||
      (body.kind === "team" && typeof body.team_code !== "string") ||
      (body.trade !== undefined && !TRADES.some((t) => t.id === body.trade))
    )
      throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    const giveBack = takeVerify(`${mobile ?? body.mobile.slice(0, 32)}|${req.ip}`, reply);
    const wait = mobile ? pending.get(mobile) : undefined;
    if (!mobile || !wait || now().getTime() - wait.start >= SIGNUP_OTP_MS || wait.otp !== body.otp)
      throw new ApiException(401, "bad_login");
    let teamShop: number | null = null;
    if (body.kind === "team") {
      const rows = await db.query<{ id: number }>(
        "SELECT id FROM shop WHERE team_code = $1 AND kind = 'team'",
        [normaliseTeamCode(body.team_code as string)],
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
        // Solo: a shop of one, named after its person (gap decision D5).
        const shopId =
          teamShop ??
          (
            await q.query<{ id: number }>(
              "INSERT INTO shop (name, kind, trade) VALUES ($1, 'solo', $2) RETURNING id",
              [wait.name, body.trade ?? "general"],
            )
          )[0]?.id;
        const rows = await q.query<{ id: number }>(
          `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [shopId, wait.name, spoken, mobile, wait.otp, teamShop === null ? "solo" : "technician"],
        );
        return rows[0]?.id as number;
      });
    } catch (err) {
      // Two verifies of one number at once: the phone's unique index refuses the second.
      if ((err as { code?: string }).code === "23505") throw taken();
      throw err;
    }
    giveBack();
    pending.delete(mobile);
    const res: LoginResponse = await openSession(deps, userId);
    return res;
  });
}
