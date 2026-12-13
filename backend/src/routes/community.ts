// Community: the members of an area, their rates, job offers, parts and asks (docs/design/community-proposal-2026-12-13.html).
// Another shop's customer names, amounts and job ids never leave here; the one exception is the customer of an offer,
// shown to the member who took it (and to the one who offered it).
import type {
  Community,
  CommunityAction,
  CommunityAsk,
  CommunityOffer,
  CommunityPart,
  CommunityPerson,
  CommunityPostRequest,
  CommunityProfile,
  CommunityRate,
} from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { canon } from "../ask/community.ts"; // spoken sentences may be in Devanagari
import { MAX_ID } from "../config.ts";
import type { Db } from "../db.ts";
import { ApiException, badRequest, notAllowed, notFound, textOk } from "../errors.ts";
import { addDays, istDay } from "../time.ts";
import type { Auth, AuthHook } from "./auth.ts";

export const DEMO_AREA = "Andheri East";
const SERVICE_DUE_DAYS = 90;
const taken = () => new ApiException(409, "already_taken");

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// A rate's key words: all must appear in the job's text. Words that say what was done, not what it was done to, are dropped.
const STOP = new Set([
  "and",
  "the",
  "repair",
  "install",
  "installation",
  "fitting",
  "replace",
  "replacement",
  "change",
  "work",
  "service",
]);
const keyWords = (item: string) =>
  item
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));

type Line = { text: string; amount: number };
function yoursOf(item: string, lines: Line[]): number | null {
  const words = keyWords(item);
  if (words.length === 0) return null;
  return lines.find((l) => words.every((w) => canon(l.text).includes(w)))?.amount ?? null; // lines are newest first
}

function rateOf(
  r: { item: string; low: number; high: number; reports: number },
  yours: number | null,
): CommunityRate {
  const verdict = yours === null ? null : yours > r.high ? "over" : yours < r.low ? "under" : "in";
  const diff =
    verdict === "over"
      ? (yours as number) - r.high
      : verdict === "under"
        ? r.low - (yours as number)
        : 0;
  return { ...r, yours, verdict, diff };
}

type PostRow = {
  id: number;
  user_id: number;
  kind: "job_offer" | "part_have" | "part_ask";
  text: string;
  price_text: string | null;
  trade: string | null;
  status: "open" | "taken";
  taker_user_id: number | null;
  due_date: string | null;
  customer: string | null;
};

/** The area's rates, each with the caller's own latest price for it (parts bought, work charged); no price when `withMoney` is false. */
/** One shop's own prices, newest first: what it paid for parts and what it charged for work. */
async function linesOf(q: Db, shopId: number): Promise<{ costs: Line[]; charges: Line[] }> {
  const costs = await q.query<Line>(
    `SELECT i.description AS text, i.amount FROM job_item i JOIN job j ON j.id = i.job_id
       LEFT JOIN job_update u ON u.id = i.update_id
      WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND i.deleted_at IS NULL AND i.kind = 'cost'
      ORDER BY coalesce(u.created_at, i.created_at) DESC, i.id DESC`,
    [shopId],
  );
  // A spoken cost has no item line: the sentence that carried it names the part ("MCB 32A 400 ka"). Only a turn
  // with one cost is read this way, and after the itemised lines, so an itemised price always wins.
  costs.push(
    ...(await q.query<Line>(
      `SELECT t.transcript AS text, u.amount FROM job_update u JOIN job j ON j.id = u.job_id
         JOIN job_update t ON t.job_id = u.job_id AND t.created_at = u.created_at AND t.transcript <> ''
          AND t.deleted_at IS NULL
        WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND u.deleted_at IS NULL AND u.amount_kind = 'cost'
          AND (SELECT count(*) FROM job_update c WHERE c.job_id = u.job_id AND c.created_at = u.created_at
                AND c.amount_kind = 'cost' AND c.deleted_at IS NULL) = 1
        ORDER BY u.created_at DESC, u.id DESC`,
      [shopId],
    )),
  );
  const charges = await q.query<Line>(
    `SELECT text, amount FROM (
       SELECT i.description AS text, i.amount, coalesce(u.created_at, i.created_at) AS at
         FROM job_item i JOIN job j ON j.id = i.job_id LEFT JOIN job_update u ON u.id = i.update_id
        WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND i.deleted_at IS NULL AND i.kind = 'charge'
       UNION ALL
       SELECT u.work_done, u.amount, u.created_at
         FROM job_update u JOIN job j ON j.id = u.job_id
        WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND u.deleted_at IS NULL
          AND u.amount_kind = 'charged' AND u.work_done IS NOT NULL) x
      ORDER BY at DESC`,
    [shopId],
  );
  return { costs, charges };
}

/**
 * The area rates as this shop sees them. The pool is the seeded area range plus what real members paid and charged
 * in their own jobs: each member's latest price for an item is one more report, and another member's price can widen
 * the range. The caller's own price never moves the range it is measured against. No names leave this function.
 */
export async function ratesOf(
  q: Db,
  shopId: number,
  withMoney: boolean,
): Promise<{ parts: CommunityRate[]; labour: CommunityRate[] }> {
  const own = withMoney ? await linesOf(q, shopId) : { costs: [], charges: [] };
  // shortcut: reads every member shop's lines on each call (20 shops at most), move to a stored report table when real areas fill
  // Judge-kit logins (no_voice_cap) are copies of the demo shop: a copy's prices are not another member's report.
  const shops = await q.query<{ shop_id: number }>(
    `SELECT DISTINCT u.shop_id FROM community_member m JOIN "user" u ON u.id = m.user_id
      WHERE m.sample = false AND m.area = $2 AND u.shop_id <> $1 AND NOT u.no_voice_cap LIMIT 20`,
    [shopId, DEMO_AREA],
  );
  const others: { costs: Line[]; charges: Line[] }[] = [];
  for (const s of shops) others.push(await linesOf(q, s.shop_id));
  const rateRows = await q.query<{
    kind: string;
    item: string;
    low: number;
    high: number;
    reports: number;
  }>(
    "SELECT kind, item, low, high, reports FROM community_rate WHERE area = $1 AND reports >= 3 ORDER BY item",
    [DEMO_AREA],
  );
  const pooled = (r: (typeof rateRows)[number]) => {
    const pick = (l: { costs: Line[]; charges: Line[] }) =>
      yoursOf(r.item, r.kind === "part" ? l.costs : l.charges);
    const yours = pick(own);
    // A price far outside the range is a different thing with the same name (or a slip), not a report.
    const theirs = others
      .map(pick)
      .filter((v): v is number => v !== null && v >= r.low / 2 && v <= r.high * 2);
    return rateOf(
      {
        item: r.item,
        low: Math.min(r.low, ...theirs),
        high: Math.max(r.high, ...theirs),
        reports: r.reports + theirs.length + (yours === null ? 0 : 1),
      },
      yours,
    );
  };
  return {
    parts: rateRows.filter((r) => r.kind === "part").map(pooled),
    labour: rateRows.filter((r) => r.kind === "labour").map(pooled),
  };
}

/** The caller's own open jobs that are not offered yet: what they can offer. */
export const openJobsOf = (q: Db, shopId: number) =>
  q.query<{ job_id: number; work: string; customer: string }>(
    `SELECT j.id AS job_id, coalesce(c.name, '') AS customer,
            coalesce((SELECT work_done FROM job_update WHERE job_id = j.id AND work_done IS NOT NULL
                        AND deleted_at IS NULL ORDER BY created_at DESC, id DESC LIMIT 1),
                     j.complaint, 'Job ' || j.number) AS work
       FROM job j LEFT JOIN customer c ON c.id = j.customer_id
      WHERE j.shop_id = $1 AND j.status <> 'completed' AND j.deleted_at IS NULL
        AND j.id NOT IN (SELECT job_id FROM community_post WHERE job_id IS NOT NULL)
      ORDER BY j.number DESC`,
    [shopId],
  );

export const ensureMember = (q: Db, userId: number) =>
  q.query(
    "INSERT INTO community_member (user_id, area) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING",
    [userId, DEMO_AREA],
  );

/** Free today (`today` an IST day) or not free; the route and the spoken command share it. */
export async function setFree(q: Db, userId: number, free: boolean, today: string): Promise<void> {
  await ensureMember(q, userId);
  await q.query("UPDATE community_member SET free_on = $2::date WHERE user_id = $1", [
    userId,
    free ? today : null,
  ]);
}

type NewPost = { kind: string; text?: string; price_text?: string; job_id?: number };
/** Writes one post (kind already checked) with every permission and privacy check; returns its id. */
export async function addPost(
  q: Db,
  auth: { userId: number; shopId: number; role: string },
  b: NewPost,
): Promise<number> {
  let text = (b.text ?? "").trim();
  const price = b.kind === "part_have" ? (b.price_text ?? "").trim() || null : null;
  if (text.length > 200 || (price?.length ?? 0) > 40) throw badRequest();
  await ensureMember(q, auth.userId);
  const openNow = (
    await q.query<{ n: number }>(
      "SELECT count(*) AS n FROM community_post WHERE user_id = $1 AND status = 'open'",
      [auth.userId],
    )
  )[0]?.n;
  if ((openNow ?? 0) >= 20) throw new ApiException(429, "slow_down"); // at most 20 open posts a member
  const trade =
    (await q.query<{ trade: string }>("SELECT trade FROM shop WHERE id = $1", [auth.shopId]))[0]
      ?.trade ?? null;
  let jobId: number | null = null;
  if (b.kind === "job_offer") {
    if (auth.role === "technician") throw notAllowed();
    if (typeof b.job_id !== "number" || !Number.isInteger(b.job_id)) throw badRequest();
    const job = (await openJobsOf(q, auth.shopId)).find((j) => j.job_id === b.job_id); // own shop, open, not offered yet
    if (!job) throw notFound();
    text ||= job.work;
    if (text.length > 200) throw badRequest();
    const names = (
      await q.query<{ names: string[] }>(
        `SELECT array_remove(ARRAY[c.name, c.name_spoken] || c.aliases, NULL) AS names
           FROM job j JOIN customer c ON c.id = j.customer_id WHERE j.id = $1`,
        [job.job_id],
      )
    )[0]?.names;
    if ((names ?? []).some((n) => n !== "" && text.toLowerCase().includes(n.toLowerCase())))
      throw badRequest();
    jobId = job.job_id;
  } else if (text === "") throw badRequest();
  try {
    return (
      await q.query<{ id: number }>(
        `INSERT INTO community_post (user_id, kind, text, price_text, trade, job_id)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [auth.userId, b.kind, textOk(text), price, trade && cap(trade), jobId],
      )
    )[0]?.id as number;
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw taken(); // the same job offered twice at once
    throw err;
  }
}

/** A manager or solo owner takes an open offer; 403 for a technician or their own offer, 404 none, 409 already taken. */
export async function takePost(
  q: Db,
  auth: { userId: number; role: string },
  id: number,
): Promise<void> {
  if (auth.role === "technician") throw notAllowed();
  await ensureMember(q, auth.userId);
  const won = await q.query(
    `UPDATE community_post SET status = 'taken', taker_user_id = $2
      WHERE id = $1 AND kind = 'job_offer' AND status = 'open' AND user_id <> $2
        AND NOT EXISTS (SELECT 1 FROM job WHERE id = community_post.job_id AND deleted_at IS NOT NULL)
      RETURNING id`,
    [id, auth.userId],
  );
  if (won.length === 1) {
    // Someone who has just taken a job is not free today any more.
    await q.query("UPDATE community_member SET free_on = NULL WHERE user_id = $1", [auth.userId]);
    return;
  }
  const p = (
    await q.query<{ user_id: number }>(
      `SELECT p.user_id FROM community_post p LEFT JOIN job j ON j.id = p.job_id
        WHERE p.id = $1 AND p.kind = 'job_offer' AND j.deleted_at IS NULL`,
      [id],
    )
  )[0];
  if (!p) throw notFound();
  if (p.user_id === auth.userId) throw notAllowed();
  throw taken();
}

export function registerCommunity(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const { db } = deps;
  const opts = { onRequest: authHook };

  /** A path id: digits, else 400; one no Postgres integer holds is no row, 404 (as in routes/jobs.ts). */
  const pathId = (raw: string): number => {
    if (!/^\d+$/.test(raw)) throw badRequest();
    if (Number(raw) > MAX_ID) throw notFound();
    return Number(raw);
  };

  async function build(auth: Auth): Promise<Community> {
    const me = auth.userId;
    const today = istDay(deps.now());
    const tech = auth.role === "technician";
    const people = new Map<number, CommunityPerson>();
    const memberIds = new Set<number>();
    const members = await db.query<CommunityPerson & { member: boolean; show_phone: boolean }>(
      `SELECT u.id AS user_id, u.name, s.trade, coalesce(m.area, $1) AS area,
              CASE WHEN coalesce(m.show_phone, false) THEN u.phone END AS phone,
              coalesce(m.free_on = $2::date, false) AS free, m.user_id IS NOT NULL AS member,
              coalesce(m.show_phone, false) AS show_phone
         FROM "user" u JOIN shop s ON s.id = u.shop_id LEFT JOIN community_member m ON m.user_id = u.id
        WHERE m.user_id IS NOT NULL OR u.id = $3
           OR u.id IN (SELECT user_id FROM community_post UNION SELECT user_id FROM community_reply
                       UNION SELECT taker_user_id FROM community_post WHERE taker_user_id IS NOT NULL)
        ORDER BY u.id`,
      [DEMO_AREA, today, me],
    );
    let meRow = members[0] as (typeof members)[number];
    for (const m of members) {
      people.set(m.user_id, {
        user_id: m.user_id,
        name: m.name,
        trade: cap(m.trade),
        area: m.area,
        phone: m.phone,
        free: m.free,
      });
      if (m.member) memberIds.add(m.user_id);
      if (m.user_id === me) meRow = m;
    }
    const person = (id: number) => people.get(id) as CommunityPerson;

    const rates = await ratesOf(db, auth.shopId, !tech); // money: never for a technician (they see no amounts anywhere in the app)

    const jobsToday =
      (
        await db.query<{ n: number }>(
          `SELECT count(*) AS n FROM job WHERE shop_id = $1 AND status <> 'completed'
              AND deleted_at IS NULL AND ($2::int IS NULL OR assigned_to = $2)`,
          [auth.shopId, tech ? me : null],
        )
      )[0]?.n ?? 0;

    const posts = await db.query<PostRow>(
      // The customer's name is selected only for the member who offered the job and the one who took it.
      `SELECT * FROM (
         SELECT p.id, p.user_id, p.kind, p.text, p.price_text, p.trade, p.status, p.taker_user_id, j.due_date,
                CASE WHEN p.user_id = $1 OR p.taker_user_id = $1 THEN c.name END AS customer,
                row_number() OVER (PARTITION BY p.kind ORDER BY p.id DESC) AS rn
           FROM community_post p LEFT JOIN job j ON j.id = p.job_id LEFT JOIN customer c ON c.id = j.customer_id
          WHERE j.deleted_at IS NULL) x
        WHERE rn <= 50 ORDER BY id DESC`,
      [me],
    );
    const dayOf = (d: string | null) =>
      d === null || d <= today ? "today" : d === addDays(today, 1) ? "tomorrow" : d;
    const offerOf = (p: PostRow): CommunityOffer => ({
      id: p.id,
      text: p.text,
      trade: p.trade ?? person(p.user_id).trade,
      area: person(p.user_id).area,
      day: dayOf(p.due_date),
      by: person(p.user_id),
      status: p.status,
      mine: p.user_id === me,
      taken_by_me: p.taker_user_id === me,
      customer: p.user_id === me || p.taker_user_id === me ? p.customer : null,
    });
    const offers = tech
      ? []
      : posts
          .filter(
            (p) =>
              p.kind === "job_offer" &&
              p.user_id !== me &&
              (p.status === "open" || p.taker_user_id === me),
          )
          .map(offerOf);
    const myOffers = tech
      ? []
      : posts
          .filter((p) => p.kind === "job_offer" && p.user_id === me)
          .map((p) => ({
            ...offerOf(p),
            taker: p.taker_user_id === null ? null : person(p.taker_user_id),
          }));

    const replies = await db.query<{ post_id: number; user_id: number }>(
      "SELECT post_id, user_id FROM community_reply ORDER BY created_at",
    );
    const asks: CommunityAsk[] = posts
      .filter((p) => p.kind === "part_ask")
      .map((p) => {
        const have = replies.filter((r) => r.post_id === p.id);
        return {
          id: p.id,
          text: p.text,
          by: person(p.user_id),
          mine: p.user_id === me,
          have: have.map((r) => person(r.user_id)),
          i_have: have.some((r) => r.user_id === me),
        };
      });
    const parts: CommunityPart[] = posts
      .filter((p) => p.kind === "part_have")
      .map((p) => ({
        id: p.id,
        text: p.text,
        price_text: p.price_text,
        by: person(p.user_id),
        mine: p.user_id === me,
      }));

    const openJobs = tech ? [] : await openJobsOf(db, auth.shopId);

    const mePerson = person(me);
    return {
      area: DEMO_AREA,
      members: memberIds.size,
      sample: true,
      me: {
        user_id: me,
        name: mePerson.name,
        trade: mePerson.trade,
        area: mePerson.area,
        free: mePerson.free,
        show_phone: meRow.show_phone,
        can_offer: !tech,
      },
      jobs_today: jobsToday,
      rates,
      offers,
      my_offers: myOffers,
      my_open_jobs: openJobs,
      parts,
      asks,
      people: [...memberIds].filter((id) => id !== me).map(person),
    };
  }

  app.get("/api/community", opts, async (req): Promise<Community> => {
    await ensureMember(db, req.auth.userId); // the app shows the visibility notice on this first look
    return build(req.auth);
  });

  app.get("/api/community/people/:userId", opts, async (req): Promise<CommunityProfile> => {
    const id = pathId((req.params as { userId: string }).userId);
    const c = await build(req.auth);
    const p = id === c.me.user_id ? undefined : c.people.find((x) => x.user_id === id);
    const self =
      id === c.me.user_id
        ? {
            user_id: id,
            name: c.me.name,
            trade: c.me.trade,
            area: c.me.area,
            phone: null,
            free: c.me.free,
          }
        : undefined;
    const base = p ?? self;
    if (!base) throw notFound();
    const m = (
      await db.query<{ does: string | null; since: string; taken: number; given: number }>(
        `SELECT m.does, m.joined_on AS since,
                (SELECT count(*) FROM community_post WHERE kind = 'job_offer' AND taker_user_id = m.user_id) AS taken,
                (SELECT count(*) FROM community_post WHERE kind = 'job_offer' AND user_id = m.user_id AND status = 'taken') AS given
           FROM community_member m WHERE m.user_id = $1`,
        [id],
      )
    )[0];
    if (!m) throw notFound();
    return {
      ...base,
      does: m.does,
      since: m.since,
      shared: { taken: m.taken, given: m.given },
      parts: c.parts
        .filter((x) => x.by.user_id === id)
        .map(({ id: pid, text, price_text }) => ({ id: pid, text, price_text })),
    };
  });

  app.post("/api/community/free", opts, async (req) => {
    const b = req.body as { free?: unknown } | undefined;
    if (typeof b?.free !== "boolean") throw badRequest();
    await setFree(db, req.auth.userId, b.free, istDay(deps.now()));
    return { free: b.free };
  });

  app.post("/api/community/phone", opts, async (req) => {
    const b = req.body as { show?: unknown } | undefined;
    if (typeof b?.show !== "boolean") throw badRequest();
    await ensureMember(db, req.auth.userId);
    await db.query("UPDATE community_member SET show_phone = $2 WHERE user_id = $1", [
      req.auth.userId,
      b.show,
    ]);
    return { show_phone: b.show };
  });

  app.post("/api/community/posts", opts, async (req) => {
    const auth = req.auth;
    const b = (req.body ?? {}) as Partial<CommunityPostRequest>;
    const kinds = ["job_offer", "part_have", "part_ask"];
    if (typeof b.kind !== "string" || !kinds.includes(b.kind)) throw badRequest();
    if (b.text !== undefined && typeof b.text !== "string") throw badRequest();
    if (b.price_text !== undefined && typeof b.price_text !== "string") throw badRequest();
    const id = await addPost(db, auth, b as NewPost);
    const c = await build(auth);
    return b.kind === "job_offer"
      ? c.my_offers.find((o) => o.id === id)
      : b.kind === "part_have"
        ? c.parts.find((o) => o.id === id)
        : c.asks.find((o) => o.id === id);
  });

  app.post("/api/community/posts/:id/take", opts, async (req) => {
    if (req.auth.role === "technician") throw notAllowed();
    await takePost(db, req.auth, pathId((req.params as { id: string }).id));
    return { ok: true };
  });

  app.post("/api/community/posts/:id/have", opts, async (req) => {
    const id = pathId((req.params as { id: string }).id);
    await ensureMember(db, req.auth.userId);
    const p = (
      await db.query<{ user_id: number }>(
        "SELECT user_id FROM community_post WHERE id = $1 AND kind = 'part_ask'",
        [id],
      )
    )[0];
    if (!p) throw notFound();
    if (p.user_id === req.auth.userId) throw notAllowed();
    await db.query(
      "INSERT INTO community_reply (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [id, req.auth.userId],
    );
    return { ok: true };
  });

  app.get("/api/community/actions", opts, async (req): Promise<{ actions: CommunityAction[] }> => {
    const auth = req.auth;
    if (auth.role === "technician") return { actions: [] };
    const c = await build(auth);
    const actions: CommunityAction[] = [];
    const cutoff = new Date(deps.now().getTime() - SERVICE_DUE_DAYS * 86_400_000).toISOString();
    const due =
      (
        await db.query<{ n: number }>(
          `SELECT count(*) AS n FROM (
             SELECT j.customer_id FROM job j WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND j.customer_id IS NOT NULL
              GROUP BY j.customer_id HAVING max(j.created_at) < $2) x`,
          [auth.shopId, cutoff],
        )
      )[0]?.n ?? 0;
    if (due > 0) actions.push({ id: "service_due", count: due });
    const over = c.rates.parts.filter((r) => r.verdict === "over");
    if (over.length > 0)
      actions.push({
        id: "parts_over",
        count: over.length,
        amount: over.reduce((s, r) => s + r.diff, 0),
      });
    const under = c.rates.labour
      .filter((r) => r.verdict === "under")
      .sort((a, b) => b.diff - a.diff)[0];
    if (under)
      actions.push({
        id: "rate_under",
        item: under.item,
        low: under.low,
        high: under.high,
        yours: under.yours as number,
        amount: under.diff,
      });
    const free = c.people.filter((p) => p.free).length;
    if (c.jobs_today >= 2 && free > 0)
      actions.push({ id: "share_work", count: c.jobs_today, amount: free });
    return { actions };
  });
}
