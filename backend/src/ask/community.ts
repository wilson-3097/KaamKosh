// Community questions in the chat (docs/design/community-proposal-2026-12-13.html, "Ask"): the rate of an item, the
// open jobs of other members, who has a part. Read by rules, no model, before the money questions. Only reads; the
// community routes keep their query code private, so these are minimal read-only queries of the same tables.
// Never another shop's customer name, amount or job id; a phone only when its member shows it.
import type { Line } from "@kaamkosh/shared/strings";
import type { AskCommunity } from "@kaamkosh/shared/types";
import type { Db } from "../db.ts";
import type { Role } from "../routes/auth.ts";
import { rupees } from "../say/replyAsk.ts";
import { addDays } from "../time.ts";

const AREA = "Andheri East"; // the one demo area (routes/community.ts DEMO_AREA)
const MAX_ROWS = 5;
const RATE_WORDS = new Set(["bhaav", "bhav", "rate", "price", "भाव", "रेट", "कीमत", "दाम"]);
const FILLER = new Set(
  (
    "ka ke ki kya hai ho chal raha rahi rahe milta milti what is the of a an in me near mere paas pass aas kiske kisi who has have " +
    "का के की क्या है चल रहा मिलता कितने भाव रेट कीमत दाम किसके किसी पास है कौन"
  ).split(" "),
);
// shortcut: spoken phrases are listed, not parsed; a new phrasing is a new alternative here
const JOBS =
  /(khule|khula|खुले|खुला) (kaam|काम|jobs?)|open jobs?|(aas ?paas|आस ?पास|paas ke) .*(kaam|काम|jobs?)|(kaam|काम) (mil|मिल)/;
const PARTS = /kiske ?pa+s+|kisi ke pa+s+|किसके ?पास|किसी के ?पास|who has/;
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

const tokens = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}\p{N}.]+/gu) ?? [];
const itemWords = (text: string) =>
  tokens(text).filter((w) => !FILLER.has(w) && !RATE_WORDS.has(w));

export type CommunityKind = "rate" | "jobs" | "parts";
/** Which community question this is, or null (the money logic then reads it). */
export function communityKind(text: string): CommunityKind | null {
  const t = tokens(text);
  const flat = t.join(" ");
  if (JOBS.test(flat)) return "jobs";
  if (PARTS.test(flat)) return itemWords(text).length > 0 ? "parts" : null;
  if (
    (t.some((w) => RATE_WORDS.has(w)) || /(kitne|कितने) (ka|का)/.test(flat)) &&
    itemWords(text).length > 0
  )
    return "rate";
  return null;
}

type Out = { reply: Line; community: AskCommunity };
type Who = { name: string; area: string | null; phone: string | null };
const likeAll = (words: string[]) => words.map((w) => `%${w.replace(/[\\%_]/g, "")}%`);
const dayOf = (d: string | null, today: string) =>
  d === null || d <= today ? "today" : d === addDays(today, 1) ? "tomorrow" : d;

async function rateAnswer(q: Db, userId: number, shopId: number, text: string): Promise<Out> {
  const words = itemWords(text);
  const area =
    (
      await q.query<{ area: string }>("SELECT area FROM community_member WHERE user_id = $1", [
        userId,
      ])
    )[0]?.area ?? AREA;
  const rows = await q.query<{
    kind: "part" | "labour";
    item: string;
    low: number;
    high: number;
    reports: number;
  }>(
    `SELECT kind, item, low, high, reports FROM community_rate
      WHERE area = $1 AND reports >= 3 AND lower(item) LIKE ALL ($2) ORDER BY length(item), item LIMIT 1`,
    [area, likeAll(words)],
  );
  const r = rows[0];
  if (!r)
    return {
      reply: { en: "No rate for that yet.", hi: "इसका रेट अभी नहीं है।" },
      community: { kind: "rate", group: "parts", rate: null },
    };
  // the caller's own latest price for it: parts bought (cost) or work charged, by the item's key words
  const key = r.item
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
  let yours: number | null = null;
  if (key.length > 0) {
    const like = likeAll(key);
    yours =
      (
        await q.query<{ amount: number }>(
          r.kind === "part"
            ? `SELECT i.amount FROM job_item i JOIN job j ON j.id = i.job_id LEFT JOIN job_update u ON u.id = i.update_id
                WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND i.deleted_at IS NULL AND i.kind = 'cost'
                  AND lower(i.description) LIKE ALL ($2)
                ORDER BY coalesce(u.created_at, i.created_at) DESC, i.id DESC LIMIT 1`
            : `SELECT amount FROM (
                 SELECT i.description AS text, i.amount, coalesce(u.created_at, i.created_at) AS at
                   FROM job_item i JOIN job j ON j.id = i.job_id LEFT JOIN job_update u ON u.id = i.update_id
                  WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND i.deleted_at IS NULL AND i.kind = 'charge'
                 UNION ALL
                 SELECT u.work_done, u.amount, u.created_at FROM job_update u JOIN job j ON j.id = u.job_id
                  WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND u.deleted_at IS NULL
                    AND u.amount_kind = 'charged' AND u.work_done IS NOT NULL) x
                WHERE lower(text) LIKE ALL ($2) ORDER BY at DESC LIMIT 1`,
          [shopId, like],
        )
      )[0]?.amount ?? null;
  }
  const verdict = yours === null ? null : yours > r.high ? "over" : yours < r.low ? "under" : "in";
  const diff =
    verdict === "over"
      ? (yours as number) - r.high
      : verdict === "under"
        ? r.low - (yours as number)
        : 0;
  const span = `${rupees(r.low)}-${rupees(r.high)}`;
  const own = (en: boolean) =>
    yours === null
      ? ""
      : en
        ? ` Yours: ${rupees(yours)}${verdict === "in" ? ", in range." : `, ${rupees(diff)} ${verdict}.`}`
        : ` आपका: ${rupees(yours)}${verdict === "in" ? ", रेंज में।" : `, ${rupees(diff)} ${verdict === "over" ? "ज़्यादा" : "कम"}।`}`;
  return {
    reply: {
      en: `${r.item}: ${span} near you, ${r.reports} reports.${own(true)}`,
      hi: `${r.item}: आपके इलाक़े में ${span}, ${r.reports} रिपोर्ट।${own(false)}`,
    },
    community: {
      kind: "rate",
      group: r.kind === "part" ? "parts" : "labour",
      rate: { item: r.item, low: r.low, high: r.high, reports: r.reports, yours, verdict, diff },
    },
  };
}

async function jobsAnswer(q: Db, userId: number, role: Role, today: string): Promise<Out> {
  if (role === "technician")
    return {
      reply: { en: "Job offers are for owners.", hi: "जॉब ऑफ़र मालिकों के लिए हैं।" },
      community: { kind: "jobs", rows: [] },
    };
  const rows = await q.query<Who & { text: string; trade: string | null; due: string | null }>(
    `SELECT p.text, p.trade, j.due_date AS due, u.name, coalesce(m.area, $2) AS area,
            CASE WHEN coalesce(m.show_phone, true) THEN u.phone END AS phone
       FROM community_post p JOIN "user" u ON u.id = p.user_id LEFT JOIN community_member m ON m.user_id = u.id
       LEFT JOIN job j ON j.id = p.job_id
      WHERE p.kind = 'job_offer' AND p.status = 'open' AND p.user_id <> $1 ORDER BY p.id DESC LIMIT ${MAX_ROWS}`,
    [userId, AREA],
  );
  if (rows.length === 0)
    return {
      reply: {
        en: "No open jobs from other members right now.",
        hi: "अभी दूसरे सदस्यों के कोई खुले काम नहीं हैं।",
      },
      community: { kind: "jobs", rows: [] },
    };
  return {
    reply: {
      en: `${rows.length} open job${rows.length === 1 ? "" : "s"} near you.`,
      hi: `आपके पास ${rows.length} खुले काम हैं।`,
    },
    community: {
      kind: "jobs",
      rows: rows.map((r) => ({
        text: r.text,
        by: r.name,
        area: r.area as string,
        phone: r.phone,
        extra: dayOf(r.due, today),
      })),
    },
  };
}

async function partsAnswer(q: Db, userId: number, text: string): Promise<Out> {
  const rows = await q.query<Who & { text: string; price_text: string | null }>(
    `SELECT p.text, p.price_text, u.name, coalesce(m.area, $3) AS area,
            CASE WHEN coalesce(m.show_phone, true) THEN u.phone END AS phone
       FROM community_post p JOIN "user" u ON u.id = p.user_id LEFT JOIN community_member m ON m.user_id = u.id
      WHERE p.kind = 'part_have' AND p.user_id <> $1 AND lower(p.text) LIKE ALL ($2)
      ORDER BY p.id DESC LIMIT ${MAX_ROWS}`,
    [userId, likeAll(itemWords(text)), AREA],
  );
  if (rows.length === 0)
    return {
      reply: { en: "Nobody has it listed yet.", hi: "अभी किसी ने यह लिस्ट नहीं किया है।" },
      community: { kind: "parts", rows: [] },
    };
  const first = rows[0] as (typeof rows)[number];
  return {
    reply: {
      en: `${first.name} has ${first.text}${rows.length > 1 ? `, and ${rows.length - 1} more` : ""}.`,
      hi: `${first.name} के पास ${first.text} है${rows.length > 1 ? `, और ${rows.length - 1} के पास` : ""}।`,
    },
    community: {
      kind: "parts",
      rows: rows.map((r) => ({
        text: r.text,
        by: r.name,
        area: r.area as string,
        phone: r.phone,
        extra: r.price_text,
      })),
    },
  };
}

/** The answer to a community question, or null when the text is not one. */
export async function communityAnswer(
  q: Db,
  auth: { userId: number; shopId: number; role: Role },
  text: string,
  today: string,
): Promise<Out | null> {
  const kind = communityKind(text);
  if (kind === "jobs") return jobsAnswer(q, auth.userId, auth.role, today);
  if (kind === "parts") return partsAnswer(q, auth.userId, text);
  if (kind === "rate") return rateAnswer(q, auth.userId, auth.shopId, text);
  return null;
}
