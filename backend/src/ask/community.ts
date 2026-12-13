// Community questions in the chat (docs/design/community-proposal-2026-12-13.html, "Ask"): the rate of an item, the
// open jobs of other members, who has a part. Read by rules, no model, before the money questions. Only reads; the
// community routes keep their query code private, so these are minimal read-only queries of the same tables.
// Never another shop's customer name, amount or job id; a phone only when its member shows it.
import type { Line } from "@kaamkosh/shared/strings";
import type { AskCommunity } from "@kaamkosh/shared/types";
import type { Db } from "../db.ts";
import type { Role } from "../routes/auth.ts";
import { ratesOf } from "../routes/community.ts";
import { devaEnglish } from "../say/devaEnglish.ts";
import { rupees } from "../say/replyAsk.ts";
import { addDays } from "../time.ts";

const AREA = "Andheri East"; // the one demo area (routes/community.ts DEMO_AREA)
const MAX_ROWS = 5;
const RATE_WORDS = new Set([
  "bhaav",
  "bhav",
  "rate",
  "rates",
  "price",
  "daam",
  "dam",
  "kimat",
  "keemat",
  "भाव",
  "रेट",
  "कीमत",
  "दाम",
]);
const FILLER = new Set(
  (
    "ka ke ki kya hai ho chal raha rahi rahe milta milti what is the of a an in me near mere paas pass aas kiske kisi who has have " +
    "का के की क्या है चल रहा मिलता कितने भाव रेट कीमत दाम किसके किसी पास है कौन " +
    // the words of the questions that ask for a list or an item: never part of the item's name
    "kaun kaunse konse which kahan where milega milenge mil sakta sakti available hain list parts part saman any koi se sab sabhi " +
    "all show batao bata dikhao kitna kitne kitni mein hum main mujhe please hi bhi to toh " +
    "कौन कौनसे कहाँ कहां मिलेगा मिलेंगे उपलब्ध हैं पार्ट्स पार्ट सामान से बताओ दिखाओ कोई में"
  ).split(" "),
);
// shortcut: spoken phrases are listed, not parsed; a new phrasing is a new alternative here
const JOBS = new RegExp(
  [
    "(khule|khula|खुले|खुला) (kaam|काम|jobs?)",
    "open jobs?",
    "(aas ?paas|आस ?पास|paas ke) .*(kaam|काम|jobs?)",
    "(kaam|काम) (mil|मिल)",
    "(koi|कोई|any) (kaam|काम|jobs?|work)( \\S+)? (hai|है|hain|milega|mil|available|chahiye|चाहिए)",
    "(kaam|काम) (chahiye|चाहिए|available|उपलब्ध|hai kya|है क्या)",
    "jobs? available|available jobs?|jobs? (near|nearby) me",
    "(electrician|plumber|painter|mechanic|carpenter|ac|इलेक्ट्रीशियन|इलेक्ट्रिशियन|प्लंबर|पेंटर|मैकेनिक|कारपेंटर|एसी) (ka|ke|ki|का|के|की) (kaam|काम|jobs?) (hai|है|milega|mil|available|chahiye|चाहिए)",
  ].join("|"),
);
const PEOPLE = new RegExp(
  [
    "(kaun|कौन|who|koi|कोई|anyone|kitne|कितने) .*(free|khaali|khali|फ्री|खाली)",
    "(free|khaali|khali|फ्री|खाली) (members?|log|लोग|hai kya|है क्या)",
    "(kis|किस) ?(ke|के) (paas|पास) (time|टाइम|वक्त|samay|समय)",
    "(kiske|किसके) (paas|पास) (time|टाइम|वक्त|samay|समय)",
  ].join("|"),
);
const MINE = new RegExp(
  [
    "(mera|meri|mere|मेरा|मेरी|मेरे) .*(kaam|काम|job|offer|ऑफर).*(kisi|kisine|किसी|koi|liya|लिया|taken|took|accept|mila)",
    "(did|has|have) (anyone|someone|somebody) (take|taken|took|accept)",
    "(kisi ?ne|किसी ?ने|koi ?ne) (mera|meri|mere|मेरा|मेरी|मेरे|offer)",
    "my (offers?|jobs?) (status|taken)|(mere|मेरे) (offers?|ऑफर)",
  ].join("|"),
);
const ASKS = new RegExp(
  [
    "(kisi ?ko|किसी ?को|kisko|किसको|who|कौन) .*(chahiye|चाहिए|need|needs|looking for)",
    "part asks?|(kaunsa|कौन ?सा|kaun sa) (part|पार्ट) (chahiye|चाहिए)",
  ].join("|"),
);
const OVER = new RegExp(
  [
    "overpay|over ?paying|paying (too much|more)|pay too much",
    "(zyada|jyada|ज़्यादा|ज्यादा) (paisa |paise |rate )?(de|dena|pay)( |$)",
    "(mehenga|mehnga|mahanga|mahenga|महंगा|महँगा) (pad|le|mil|kharid|hai|है)",
    "(part|parts|पार्ट|पार्ट्स|saman|सामान) .*(mehenga|mehnga|mahanga|महंगा)",
  ].join("|"),
);
const UNDER = new RegExp(
  [
    "under ?charg|charging (too )?(less|low|little)",
    "(mera|meri|mere|मेरा|मेरी|मेरे) (rate|rates|रेट|mazdoori|मज़दूरी|मजदूरी|charge|चार्ज) (kam|कम|low)",
    "(rate|रेट) (kam|कम) (hai|है|to|toh)",
    "(rate|रेट|charge|चार्ज|mazdoori|मज़दूरी|मजदूरी) (badha|बढ़ा|बढा|increase|raise)",
    "(kam|कम) (charge|चार्ज|rate|रेट|paise|paisa) (le|lag|kar|leta|rah)",
  ].join("|"),
);
// a work-and-money sentence is the Hisaab's, whatever else it says
const MONEY =
  /paisa|paise|पैसा|पैसे|baaki|बाकी|udhaar|उधार|kamaya|कमाया|profit|munafa|मुनाफ़ा|bill|बिल|payment|पेमेंट|income|kharcha|खर्चा|mahin|महीन|hafte|हफ्ते|week|month|saal|साल|(hua|hue|kiya|kiye|हुआ|हुए|किया|किए)$/;
const HAS =
  /kiske ?pa+s+|kisi ke pa+s+|किसके ?पास|किसी के ?पास|who has|who sells|(kahan|कहाँ|कहां|where) (milega|मिलेगा|mil)|(available|उपलब्ध|milega|मिलेगा|milenge|मिलेंगे) (hai|hain|है|हैं|kya|क्या)/;
const LIST =
  /(parts?|पार्ट्स?|saman|सामान) (available|उपलब्ध|list|hain|हैं)|available (parts?|saman)|(kaun ?kaun|कौन ?कौन|kaunse|konse|कौनसे|कौन से|which|what|kya kya|क्या क्या) .*(parts?|पार्ट्स?|सामान|saman)|(kya kya|क्या क्या) (milega|मिलेगा|available|उपलब्ध)/;
// a trade said in the question, and "for my trade"
const TRADES: [RegExp, string][] = [
  [/electric|इलेक्ट्र|bijli|बिजली/, "electrician"],
  [/plumb|प्लंबर|\bnal\b/, "plumber"],
  [/(^| )ac( |$)|fridge|फ्रिज|एसी/, "ac"],
];
const MY_TRADE =
  /(mere|apne|my|मेरे|अपने) (trade|ट्रेड|kaam ka|काम का)|mere liye|for me|मेरे लिए|for my trade/;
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

// Devanagari and speech-engine spellings of the seeded items (seed.ts RATES): "एम सी बी", "em see bee" are MCB
const ALIASES: [RegExp, string][] = [
  [/एम\s*सी\s*बी|em\s*(?:see|si|c)\s*bee?|emcb/g, "mcb"],
  [/कॉ?पर\s*(?:वायर|तार)|कापर\s*वायर|ताँ?बे\s*(?:का|के)\s*तार/g, "copper wire"],
  [/ग[ीि](?:ज\u093C?|\u095B)र/g, "geyser"],
];
/** The words as the rules read them: Devanagari English made Latin, the aliases put back, lower case. */
export const canon = (text: string): string =>
  ALIASES.reduce((s, [re, to]) => s.replace(re, to), devaEnglish(text).toLowerCase());
const tokens = (text: string) => canon(text).match(/[\p{L}\p{M}\p{N}.]+/gu) ?? [];
const itemWords = (text: string) =>
  tokens(text).filter((w) => !FILLER.has(w) && !RATE_WORDS.has(w));

export type CommunityKind =
  | "rate"
  | "jobs"
  | "parts"
  | "people"
  | "mine"
  | "over"
  | "under"
  | "asks";
/** Which community question this is, or null (the money logic then reads it). */
export function communityKind(text: string): CommunityKind | null {
  const t = tokens(text);
  const flat = t.join(" ");
  if (MINE.test(flat)) return "mine";
  if (OVER.test(flat)) return "over";
  if (UNDER.test(flat)) return "under";
  if (MONEY.test(flat)) return null;
  if (PEOPLE.test(flat)) return "people";
  if (ASKS.test(flat)) return "asks";
  if (JOBS.test(flat)) return "jobs";
  if (LIST.test(flat)) return "parts";
  if (HAS.test(flat)) return itemWords(text).length > 0 ? "parts" : null;
  if (
    (t.some((w) => RATE_WORDS.has(w)) || /(kitne|कितने) (ka|का|ki|की|mein|me|में)( |$)/.test(flat)) &&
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
  // The range and the count as the Community page shows them: the seeded pool plus members' own jobs.
  if (r) {
    const all = await ratesOf(q, shopId, true);
    const live = [...all.parts, ...all.labour].find((x) => x.item === r.item);
    if (live)
      Object.assign(r, { low: live.low, high: live.high, reports: live.reports ?? r.reports });
  }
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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

async function jobsAnswer(
  q: Db,
  auth: { userId: number; shopId: number; role: Role },
  text: string,
  today: string,
): Promise<Out> {
  if (auth.role === "technician")
    return {
      reply: { en: "Job offers are for owners.", hi: "जॉब ऑफ़र मालिकों के लिए हैं।" },
      community: { kind: "jobs", rows: [] },
    };
  const flat = tokens(text).join(" ");
  const trade = MY_TRADE.test(flat)
    ? (
        await q.query<{ trade: string }>("SELECT trade FROM shop WHERE id = $1", [auth.shopId])
      )[0]?.trade?.toLowerCase()
    : TRADES.find(([re]) => re.test(flat))?.[1];
  const when = /(^| )(kal|tomorrow|कल)( |$)/.test(flat)
    ? "tomorrow"
    : /(^| )(aaj|today|आज)( |$)/.test(flat)
      ? "today"
      : null;
  const found = await q.query<Who & { text: string; trade: string | null; due: string | null }>(
    `SELECT p.text, p.trade, j.due_date AS due, u.name, coalesce(m.area, $2) AS area,
            CASE WHEN coalesce(m.show_phone, true) THEN u.phone END AS phone
       FROM community_post p JOIN "user" u ON u.id = p.user_id LEFT JOIN community_member m ON m.user_id = u.id
       LEFT JOIN job j ON j.id = p.job_id
      WHERE p.kind = 'job_offer' AND p.status = 'open' AND p.user_id <> $1
        AND ($3::text IS NULL OR lower(coalesce(p.trade, '')) LIKE '%' || $3 || '%')
      ORDER BY p.id DESC LIMIT 50`,
    [auth.userId, AREA, trade ?? null],
  );
  const rows = found
    .filter((r) => when === null || dayOf(r.due, today) === when)
    .slice(0, MAX_ROWS);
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
      en: `${plural(rows.length, "open job")} near you.`,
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

type PartRow = Who & { text: string; price_text: string | null };
const partRows = (rows: PartRow[]) =>
  rows.map((r) => ({
    text: r.text,
    by: r.name,
    area: r.area as string,
    phone: r.phone,
    extra: r.price_text,
  }));

async function partsAnswer(q: Db, userId: number, text: string): Promise<Out> {
  const words = itemWords(text);
  const rows = await q.query<PartRow>(
    `SELECT p.text, p.price_text, u.name, coalesce(m.area, $3) AS area,
            CASE WHEN coalesce(m.show_phone, true) THEN u.phone END AS phone
       FROM community_post p JOIN "user" u ON u.id = p.user_id LEFT JOIN community_member m ON m.user_id = u.id
      WHERE p.kind = 'part_have' AND p.user_id <> $1 AND ($2::text[] IS NULL OR lower(p.text) LIKE ALL ($2))
      ORDER BY p.id DESC LIMIT ${MAX_ROWS}`,
    [userId, words.length > 0 ? likeAll(words) : null, AREA],
  );
  if (rows.length === 0)
    return {
      reply: { en: "Nobody has it listed yet.", hi: "अभी किसी ने यह लिस्ट नहीं किया है।" },
      community: { kind: "parts", rows: [] },
    };
  const first = rows[0] as (typeof rows)[number];
  const more = rows.length - 1;
  return {
    reply:
      words.length === 0
        ? {
            en: `${plural(rows.length, "part")} listed: ${rows.map((r) => r.text).join(", ")}.`,
            hi: `${rows.length} पार्ट लिस्ट हैं: ${rows.map((r) => r.text).join(", ")}।`,
          }
        : {
            en: `${first.name} has ${first.text}${more > 0 ? `, and ${more} more` : ""}.`,
            hi: `${first.name} के पास ${first.text} है${more > 0 ? `, और ${more} के पास` : ""}।`,
          },
    community: { kind: "parts", rows: partRows(rows) },
  };
}

// Open part asks of the other members, shown in the parts card (no price)
async function asksAnswer(q: Db, userId: number): Promise<Out> {
  const rows = await q.query<Who & { text: string }>(
    `SELECT p.text, u.name, coalesce(m.area, $2) AS area,
            CASE WHEN coalesce(m.show_phone, false) THEN u.phone END AS phone
       FROM community_post p JOIN "user" u ON u.id = p.user_id LEFT JOIN community_member m ON m.user_id = u.id
      WHERE p.kind = 'part_ask' AND p.status = 'open' AND p.user_id <> $1 ORDER BY p.id DESC LIMIT ${MAX_ROWS}`,
    [userId, AREA],
  );
  if (rows.length === 0)
    return {
      reply: {
        en: "Nobody is asking for a part right now.",
        hi: "अभी किसी को कोई पार्ट नहीं चाहिए।",
      },
      community: { kind: "parts", rows: [] },
    };
  const first = rows[0] as (typeof rows)[number];
  return {
    reply: {
      en: `${plural(rows.length, "part ask")} open: ${first.name} needs ${first.text}.`,
      hi: `${rows.length} पार्ट माँगे गए हैं: ${first.name} को ${first.text}।`,
    },
    community: {
      kind: "parts",
      rows: rows.map((r) => ({ ...r, by: r.name, area: r.area as string, extra: null })),
    },
  };
}

async function peopleAnswer(q: Db, userId: number, today: string): Promise<Out> {
  const rows = await q.query<Who & { trade: string }>(
    `SELECT u.name, s.trade, m.area, CASE WHEN m.show_phone THEN u.phone END AS phone
       FROM community_member m JOIN "user" u ON u.id = m.user_id JOIN shop s ON s.id = u.shop_id
      WHERE m.free_on = $2::date AND m.user_id <> $1 ORDER BY u.id LIMIT ${MAX_ROWS}`,
    [userId, today],
  );
  if (rows.length === 0)
    return {
      reply: { en: "Nobody is marked free today yet.", hi: "आज अभी कोई फ़्री नहीं है।" },
      community: { kind: "people", rows: [] },
    };
  const list = rows
    .slice(0, 3)
    .map((r) => `${r.name} (${cap(r.trade)}, ${r.area})`)
    .join(", ");
  return {
    reply: {
      en: `${rows.length} free today: ${list}.`,
      hi: `आज ${rows.length} लोग फ़्री हैं: ${list}।`,
    },
    community: {
      kind: "people",
      rows: rows.map((r) => ({
        text: cap(r.trade),
        by: r.name,
        area: r.area as string,
        phone: r.phone,
        extra: null,
      })),
    },
  };
}

async function mineAnswer(q: Db, userId: number): Promise<Out> {
  const rows = await q.query<{
    text: string;
    status: string;
    name: string | null;
    area: string | null;
    phone: string | null;
  }>(
    `SELECT p.text, p.status, t.name, tm.area, CASE WHEN tm.show_phone THEN t.phone END AS phone
       FROM community_post p LEFT JOIN "user" t ON t.id = p.taker_user_id
       LEFT JOIN community_member tm ON tm.user_id = t.id
      WHERE p.kind = 'job_offer' AND p.user_id = $1 ORDER BY p.id DESC LIMIT ${MAX_ROWS}`,
    [userId],
  );
  if (rows.length === 0)
    return {
      reply: { en: "You have not offered a job yet.", hi: "आपने अभी कोई काम ऑफ़र नहीं किया।" },
      community: { kind: "mine", rows: [] },
    };
  const taken = rows.filter((r) => r.status === "taken");
  const first = taken[0];
  return {
    reply: {
      en: `${taken.length} of ${plural(rows.length, "offer")} taken${first ? `: ${first.text} by ${first.name}` : ""}; ${rows.length - taken.length} waiting.`,
      hi: `${rows.length} ऑफ़र में से ${taken.length} ले लिए गए${first ? `: ${first.text}, ${first.name} ने` : ""}; ${rows.length - taken.length} इंतज़ार में।`,
    },
    community: {
      kind: "mine",
      rows: rows.map((r) => ({
        text: r.text,
        by: r.name ?? "",
        area: r.area ?? "",
        phone: r.phone,
        extra: r.status === "taken" ? "taken" : "waiting",
      })),
    },
  };
}

// Where the caller's own latest price is over the area range (parts bought) or under it (work charged)
async function overUnderAnswer(
  q: Db,
  shopId: number,
  role: Role,
  kind: "over" | "under",
): Promise<Out> {
  const all = await ratesOf(q, shopId, role !== "technician");
  const rows = (kind === "over" ? all.parts : all.labour)
    .filter((r) => r.verdict === kind)
    .sort((a, b) => b.diff - a.diff)
    .slice(0, MAX_ROWS)
    .map((r) => ({
      item: r.item,
      low: r.low,
      high: r.high,
      yours: r.yours as number,
      diff: r.diff,
    }));
  const list = rows
    .slice(0, 3)
    .map((r) => `${r.item} ${rupees(r.diff)}`)
    .join(", ");
  const n = rows.length;
  if (n === 0)
    return {
      reply:
        kind === "over"
          ? { en: "No part is above the area range.", hi: "कोई पार्ट इलाक़े की रेंज से ऊपर नहीं है।" }
          : { en: "No work is below the area range.", hi: "कोई काम इलाक़े की रेंज से नीचे नहीं है।" },
      community: { kind, rows },
    };
  return {
    reply:
      kind === "over"
        ? {
            en: `You pay above the area range on ${plural(n, "part")}: ${list} over.`,
            hi: `${n} पार्ट पर आप इलाक़े की रेंज से ज़्यादा दे रहे हैं: ${list} ज़्यादा।`,
          }
        : {
            en: `You charge below the area range on ${plural(n, "work item")}: ${list} under.`,
            hi: `${n} काम पर आपका रेट इलाक़े की रेंज से कम है: ${list} कम।`,
          },
    community: { kind, rows },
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
  if (kind === "jobs") return jobsAnswer(q, auth, text, today);
  if (kind === "parts") return partsAnswer(q, auth.userId, text);
  if (kind === "rate") return rateAnswer(q, auth.userId, auth.shopId, text);
  if (kind === "people") return peopleAnswer(q, auth.userId, today);
  if (kind === "mine") return mineAnswer(q, auth.userId);
  if (kind === "asks") return asksAnswer(q, auth.userId);
  if (kind === "over" || kind === "under") return overUnderAnswer(q, auth.shopId, auth.role, kind);
  return null;
}
