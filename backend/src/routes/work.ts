// kn, bn, ta, mr, te: draft, needs native review.
// P1 item 8: "Mera kaam" (GET /api/me/work) and the public Work Passport (GET /api/passport/:token).
import { randomBytes } from "node:crypto";
import type { Line } from "@kaamkosh/shared/strings";
import { TRADES } from "@kaamkosh/shared/trades";
import type { MyWork, Passport, Stamp } from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import type { Db } from "../db.ts";
import { dayKey, monthLabel, monthShort } from "../display.ts";
import { notFound } from "../errors.ts";
import type { Pairs } from "../say/types.ts";
import { lineOf } from "../shopdb.ts";
import { type AuthHook, triesLimiter } from "./auth.ts";

type WorkRow = {
  job_id: number;
  number: number;
  at: string;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  attested: boolean;
  work_done: string | null;
  diagnosis: string | null;
  t: Pairs | null;
};

/** The user's completed jobs: assigned to them, or, unassigned, finished by their own update. The OK stamps a
 * team job "employer" unless the worker confirmed it themself. */
async function workRows(db: Db, userId: number, shopId: number): Promise<WorkRow[]> {
  return db.query<WorkRow>(
    `SELECT j.id AS job_id, j.number, j.completed_at AS at, c.name AS customer, coalesce(c.name_spoken, c.name) AS customer_hi,
            m.label AS vehicle, coalesce(m.label_spoken, m.label) AS vehicle_hi,
            (j.confirmed_at IS NOT NULL AND s.kind = 'team' AND j.confirmed_by IS DISTINCT FROM $1) AS attested,
            lw.work_done, lw.diagnosis, lw.translations AS t
       FROM job j
       JOIN shop s ON s.id = j.shop_id
       LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
       LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
       LEFT JOIN LATERAL (
         SELECT u.user_id FROM job_update u
          WHERE u.job_id = j.id AND u.deleted_at IS NULL AND u.status = 'completed'
          ORDER BY u.id DESC LIMIT 1) cu ON true
       LEFT JOIN LATERAL (
         SELECT u.work_done, u.diagnosis, u.translations FROM job_update u
          WHERE u.job_id = j.id AND u.deleted_at IS NULL AND (u.work_done IS NOT NULL OR u.diagnosis IS NOT NULL)
          ORDER BY u.id DESC LIMIT 1) lw ON true
      WHERE j.shop_id = $2 AND j.status = 'completed' AND j.deleted_at IS NULL
        AND coalesce(j.assigned_to, cu.user_id) = $1
      ORDER BY j.completed_at DESC, j.id DESC`,
    [userId, shopId],
  );
}

// Work done, else the finding; never the complaint or the need, which are more likely to name a customer.
const workOf = (r: WorkRow): Line | null =>
  r.work_done !== null ? lineOf(r.work_done, r.t?.work_done) : lineOf(r.diagnosis, r.t?.diagnosis);
/** "Today" or "Nov 28" for a row's completion day. */
const dateLabel = (at: string, now: Date): Line => {
  const day = dayKey(at);
  return day === dayKey(now.toISOString())
    ? { en: "Today", hi: "आज", kn: "ಇಂದು", bn: "আজ", ta: "இன்று", mr: "आज", te: "ఈరోజు" }
    : shortLabel(day);
};
const shortLabel = (ymd: string): Line => {
  const m = monthLabel(ymd.slice(0, 7));
  const d = Number(ymd.slice(8, 10));
  const s = monthShort(ymd.slice(0, 7));
  return {
    en: `${m.en.slice(0, 3)} ${d}`,
    hi: `${d} ${m.hi.split(" ")[0]}`,
    kn: `${d} ${s.kn}`,
    bn: `${d} ${s.bn}`,
    ta: `${d} ${s.ta}`,
    mr: `${d} ${s.mr}`,
    te: `${d} ${s.te}`,
  };
};
const sinceLabel = (rows: WorkRow[]): Line | null => {
  const first = rows[rows.length - 1];
  if (!first) return null;
  const m = monthLabel(dayKey(first.at).slice(0, 7));
  const s = monthShort(dayKey(first.at).slice(0, 7));
  return {
    en: `since ${m.en.replace(/^(\w{3})\w*/, "$1")}`,
    hi: `${m.hi} से`,
    kn: `${s.kn} ರಿಂದ`,
    bn: `${s.bn} থেকে`,
    ta: `${s.ta} முதல்`,
    mr: `${s.mr} पासून`,
    te: `${s.te} నుండి`,
  };
};
const stampOf = (r: WorkRow): Stamp => (r.attested ? "employer" : "self");

export function registerWork(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const { db } = deps;

  app.get("/api/me/work", { onRequest: authHook }, async (req): Promise<MyWork> => {
    const { userId, shopId } = req.auth;
    // Made on first use, in one statement, so two first calls agree on the token.
    const token = (
      await db.query<{ passport_token: string }>(
        `UPDATE "user" SET passport_token = coalesce(passport_token, $2) WHERE id = $1 RETURNING passport_token`,
        [userId, randomBytes(18).toString("base64url")],
      )
    )[0]?.passport_token;
    if (!token) throw notFound(); // the account went away after the session check
    const rows = await workRows(db, userId, shopId);
    const base = (deps.env.LIVE_URL ?? "").trim().replace(/\/+$/, "");
    return {
      count: rows.length,
      counts: {
        employer: rows.filter((r) => r.attested).length,
        self: rows.filter((r) => !r.attested).length,
        since: rows.length === 0 ? null : (rows[rows.length - 1] as WorkRow).at,
      },
      since_label: sinceLabel(rows),
      rows: rows.map((r) => ({
        job_id: r.job_id,
        number: r.number,
        date_label: dateLabel(r.at, deps.now()),
        at: r.at,
        customer: r.customer,
        customer_hi: r.customer_hi,
        vehicle: r.vehicle,
        vehicle_hi: r.vehicle_hi,
        work: workOf(r),
        stamp: stampOf(r),
      })),
      passport_url: `${base}/p/${token}`,
      passport_token: token,
    };
  });

  // Public. Only misses count toward the limit, so probing for tokens is slow and a shared link is not.
  const take = triesLimiter(deps.now);
  app.get("/api/passport/:token", async (req, reply): Promise<Passport> => {
    const giveBack = take(`passport|${req.ip}`, reply);
    const raw = (req.params as { token: string }).token;
    const user = /^[A-Za-z0-9_-]{16,64}$/.test(raw)
      ? (
          await db.query<{
            id: number;
            shop_id: number;
            name: string;
            name_hi: string;
            trade: string;
          }>(
            `SELECT u.id, u.shop_id, u.name, coalesce(u.name_spoken, u.name) AS name_hi, s.trade
               FROM "user" u JOIN shop s ON s.id = u.shop_id WHERE u.passport_token = $1`,
            [raw],
          )
        )[0]
      : undefined;
    if (!user) throw notFound();
    giveBack();
    const rows = await workRows(db, user.id, user.shop_id);
    const trade = TRADES.find((t) => t.id === user.trade) ?? TRADES[2];
    return {
      name: user.name,
      name_hi: user.name_hi,
      trade: trade.label,
      count: rows.length,
      counts: {
        employer: rows.filter((r) => r.attested).length,
        self: rows.filter((r) => !r.attested).length,
      },
      since_label: sinceLabel(rows),
      rows: rows.map((r) => ({
        at: r.at,
        date_label: dateLabel(r.at, deps.now()),
        work: workOf(r),
        stamp: stampOf(r),
      })),
    };
  });
}
