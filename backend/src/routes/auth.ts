// Login, me, logout, and the token hook every other route uses (design section 9).
import { randomBytes } from "node:crypto";
import type { LoginRequest, LoginResponse, Me } from "@kaamkosh/shared/types";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import { FEATURES, LOGIN_TRIES, LOGIN_WINDOW_MS } from "../config.ts";
import { ApiException, badRequest, noSession } from "../errors.ts";
import { modeFor } from "../mode.ts";

export type Role = "manager" | "technician" | "solo";
export type Auth = { sessionId: string; userId: number; shopId: number; role: Role };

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

const LAST_SEEN_EVERY_MS = 60_000;
const MAX_TRACKED_TRIES = 10_000;

type UserRow = {
  id: number;
  name: string;
  role: Role;
  otp: string | null;
  shop_id: number;
  shop_name: string;
  shop_kind: "solo" | "team";
};

const USER_SELECT = `SELECT u.id, u.name, u.role, u.otp, u.shop_id, s.name AS shop_name, s.kind AS shop_kind
                       FROM "user" u JOIN shop s ON s.id = u.shop_id`;

async function meOf(deps: Deps, u: UserRow): Promise<Me> {
  return {
    user: { id: u.id, name: u.name, role: u.role, shop_name: u.shop_name },
    shop: { id: u.shop_id, name: u.shop_name, kind: u.shop_kind },
    mode: await modeFor(deps, u),
    features: FEATURES,
  };
}

export type AuthHook = (req: FastifyRequest, reply: FastifyReply) => Promise<void>;

export function registerAuth(app: FastifyInstance, deps: Deps): { authHook: AuthHook } {
  const { db, now } = deps;
  app.decorateRequest("auth", null as never); // set by the token hook
  // Wrong tries per number and address, in memory. One instance runs (plan decision 21), so the count is whole.
  const tries = new Map<string, { start: number; count: number }>();
  const live = () => {
    const t = now().getTime();
    for (const [k, v] of tries) if (t - v.start >= LOGIN_WINDOW_MS) tries.delete(k);
  };

  const authHook: AuthHook = async (req) => {
    const header = req.headers.authorization;
    const match = typeof header === "string" ? /^Bearer (\S+)$/.exec(header) : null;
    if (!match) throw noSession();
    const rows = await db.query<{
      id: string;
      user_id: number;
      shop_id: number;
      role: Role;
      last_seen_at: string;
    }>(
      `SELECT s.id, s.user_id, s.last_seen_at, u.shop_id, u.role
         FROM session s JOIN "user" u ON u.id = s.user_id WHERE s.id = $1`,
      [match[1]],
    );
    const row = rows[0];
    if (!row) throw noSession();
    const at = now();
    if (at.getTime() - new Date(row.last_seen_at).getTime() > LAST_SEEN_EVERY_MS) {
      await db.query("UPDATE session SET last_seen_at = $2 WHERE id = $1", [
        row.id,
        at.toISOString(),
      ]);
    }
    req.auth = { sessionId: row.id, userId: row.user_id, shopId: row.shop_id, role: row.role };
  };

  app.post("/api/login", async (req, reply) => {
    const body = req.body as Partial<LoginRequest> | null;
    if (!body || typeof body.mobile !== "string" || typeof body.otp !== "string")
      throw badRequest();
    const mobile = normaliseMobile(body.mobile);
    const key = `${mobile ?? body.mobile.slice(0, 32)}|${req.ip}`;
    live();
    let entry = tries.get(key);
    if (entry && entry.count >= LOGIN_TRIES) {
      void reply.header("Retry-After", String(LOGIN_WINDOW_MS / 1000));
      throw new ApiException(429, "slow_down");
    }
    if (!entry) {
      // Full: forget the oldest key rather than stop counting new ones.
      if (tries.size >= MAX_TRACKED_TRIES) tries.delete(tries.keys().next().value as string);
      entry = { start: now().getTime(), count: 0 };
      tries.set(key, entry);
    }
    // The slot is taken before any await, so a burst of parallel tries cannot all see a count of zero.
    entry.count++;
    const user = mobile
      ? (await db.query<UserRow>(`${USER_SELECT} WHERE u.phone = $1`, [mobile]))[0]
      : undefined;
    if (!user || user.otp === null || user.otp !== body.otp)
      throw new ApiException(401, "bad_login");
    // A right try gives its slot back: only wrong tries count (plan decision 4).
    entry.count--;
    if (entry.count <= 0 && tries.get(key) === entry) tries.delete(key);
    const token = randomBytes(32).toString("base64url");
    const at = now().toISOString();
    // shortcut: the token is stored as it is, as design 9 says; hash it before real customer data.
    await db.query(
      "INSERT INTO session (id, user_id, created_at, last_seen_at) VALUES ($1, $2, $3, $3)",
      [token, user.id, at],
    );
    const res: LoginResponse = { ...(await meOf(deps, user)), token };
    return res;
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

  return { authHook };
}
