// Spoken Community commands, read by rules before any job parsing, only when the sentence was said on the
// Community screen (SayScreen "community"): free today, a part ask, a part to list, offer a job, take an offer.
// They write at once (no read-back: they are posts, not job saves) through the community route's own helpers, so every
// permission and privacy check is the route's. A question from ask/community.ts is answered too.
import type { Line } from "@kaamkosh/shared/strings";
import { communityAnswer, communityKind } from "../ask/community.ts";
import type { Db } from "../db.ts";
import { ApiException } from "../errors.ts";
import type { Role } from "../routes/auth.ts";
import { addPost, openJobsOf, setFree, takePost } from "../routes/community.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { rupees } from "./replyAsk.ts";
import type { Outcome } from "./types.ts";

export type CommunityCmd =
  | { kind: "free"; free: boolean }
  | { kind: "ask"; text: string }
  | { kind: "have"; text: string; price: string | null }
  | { kind: "offer"; words: string[] }
  | { kind: "take"; words: string[] };

const FREE = ["free", "khaali", "khali", "फ्री", "खाली"];
const BUSY = ["busy", "व्यस्त", "बिज़ी", "बिजी"];
const NOT = ["nahi", "nahin", "nhi", "नहीं", "not"];
const ME = ["hoon", "hun", "hu", "हूं", "हूँ", "am", "i", "m"];
const LE = ["lo", "lunga", "lungi", "loonga", "leta", "lega", "लो", "लूंगा", "लूँगा", "लूंगी"];
const DAY = "aaj|abhi|kal|jaldi|urgent|आज|अभी|कल|जल्दी";
const SOMEONE_ELSE = /(^|\s)(ko|को|ji|जी)(\s|$)/i; // "Sharma ji ko compressor chahiye" is a job, never a public ask
const NOT_A_PART = /^(koi |ek )?(kaam|काम|jobs?|time|टाइम|paise|paisa|पैसे|पैसा|free)(\s|$)/i;
const SKIP = new Set(
  (
    "ka ke ki ko ji jee जी kaam काम job jobs work offer ऑफर karo kar do de dedo dijiye my mera meri mere main mai मैं " +
    "le lo lunga lungi loonga take the a an i can wala wali wale ye yeh woh community please na me mein par hai hain " +
    "लो लूंगा लूँगा लूंगी के का की ले दो दे"
  ).split(" "),
);

const words = (t: string) => t.toLowerCase().match(/[\p{L}\p{M}\p{N}.]+/gu) ?? [];
const has = (w: string[], xs: string[]) => xs.some((x) => w.includes(x));

/** The command in a sentence said on the Community screen, or null (then it is a job sentence as usual). */
export function communityCommand(said: string): CommunityCmd | null {
  const t = devaEnglish(said)
    .replace(/[,।!?]+$|\.$/g, "")
    .trim();
  const w = words(t);
  const me = has(w, ME);
  const off = has(w, BUSY) || (has(w, FREE) && has(w, NOT));
  if (me && (off || has(w, FREE)) && w.length <= 7) return { kind: "free", free: !off };
  // take before offer: "le lo" is the taker's, "de do" the owner's
  if ((has(w, ["le", "ले"]) && has(w, LE)) || (has(w, ["take"]) && has(w, ["job", "work", "kaam"])))
    return { kind: "take", words: w.filter((x) => !SKIP.has(x)) };
  if (
    has(w, ["offer", "ऑफर"]) ||
    (has(w, ["kaam", "काम", "job"]) && has(w, ["de", "दे"]) && has(w, ["do", "dijiye", "दो"])) ||
    has(w, ["dedo"])
  )
    return { kind: "offer", words: w.filter((x) => !SKIP.has(x)) };
  const have =
    /^(?:mere\s+pa+s+|मेरे\s+पास)\s+(.+?)\s+(?:hai|hain|है|हैं)(?:[\s,]+(.+))?$/iu.exec(t) ??
    /^i\s+have\s+(?:an?\s+|some\s+|one\s+)?(.+?)(?:\s*,\s*|\s+for\s+|\s+at\s+|\s*@\s*)?(\d[\d,]*(?:\s*(?:rs|rupees|each))?|₹.+)?$/iu.exec(
      t,
    );
  if (have?.[1] && !SOMEONE_ELSE.test(have[1]) && !NOT_A_PART.test(have[1])) {
    const price = have[2]?.trim().replace(/^(?:rs\.?|₹)\s*/i, "") ?? "";
    return {
      kind: "have",
      text: have[1].trim(),
      price:
        price === ""
          ? null
          : /^\d[\d,]*$/.test(price)
            ? rupees(Number(price.replace(/,/g, "")))
            : price,
    };
  }
  const ask =
    new RegExp(
      `^(?:(?:mujhe|mereko|mere ko|मुझे|मेरे को)\\s+)?(?:(${DAY})\\s+)?(.+?)\\s+(chahiye|chaahiye|चाहिए|चाहिये)(?:\\s+(${DAY}))?$`,
      "iu",
    ).exec(t) ?? undefined;
  if (ask?.[2] && !SOMEONE_ELSE.test(ask[2]) && !NOT_A_PART.test(ask[2])) {
    const day = ask[1] ?? ask[4];
    return { kind: "ask", text: `${ask[2].trim()} ${ask[3]}${day ? ` ${day}` : ""}` };
  }
  const need =
    /^(?:i\s+(?:need|want)|i(?:'m| am) looking for|need|looking for)\s+(?:an?\s+|some\s+|the\s+)?(.+)$/iu.exec(
      t,
    );
  if (need?.[1] && !SOMEONE_ELSE.test(need[1]) && !NOT_A_PART.test(need[1]))
    return { kind: "ask", text: `${need[1].trim()} needed` };
  return null;
}

/** True when the Community screen reads this sentence itself (a command or a question): no model is asked about it. */
export const isCommunityLine = (said: string): boolean =>
  communityCommand(said) !== null || communityKind(said) !== null;

const done = (reply: Line): Outcome => ({ card: { kind: "done", can_undo: false }, reply });
// amber "which one?" or "not done": nothing was written
const doubt = (reply: Line): Outcome => ({
  card: { kind: "error", retry: false, doubt: true },
  reply,
});

const matches = <T>(rows: T[], hay: (r: T) => string, ws: string[]): T[] =>
  rows.filter((r) => ws.every((x) => hay(r).toLowerCase().includes(x)));

type Auth = { userId: number; shopId: number; role: Role };
const refused = (err: unknown, line: Line): Outcome => {
  if (err instanceof ApiException) return doubt(line);
  throw err;
};

async function run(q: Db, auth: Auth, c: CommunityCmd, today: string): Promise<Outcome> {
  if (c.kind === "free") {
    await setFree(q, auth.userId, c.free, today);
    return done(
      c.free
        ? { en: "Marked free today", hi: "आज फ़्री लिख दिया" }
        : { en: "Marked not free", hi: "अब फ़्री नहीं लिखा है" },
    );
  }
  if (c.kind === "ask" || c.kind === "have") {
    try {
      await addPost(q, auth, {
        kind: c.kind === "ask" ? "part_ask" : "part_have",
        text: c.text,
        ...(c.kind === "have" && c.price !== null && { price_text: c.price }),
      });
    } catch (err) {
      return refused(err, {
        en: "Not posted: too many open posts or the text is too long.",
        hi: "पोस्ट नहीं हुआ: खुले पोस्ट बहुत हैं या टेक्स्ट लंबा है।",
      });
    }
    return done({
      en: `Posted: ${c.text}${c.kind === "have" && c.price ? `, ${c.price}` : ""}`,
      hi: `पोस्ट किया: ${c.text}${c.kind === "have" && c.price ? `, ${c.price}` : ""}`,
    });
  }
  if (auth.role === "technician")
    return doubt({
      en: "Offering and taking jobs is for owners.",
      hi: "काम ऑफ़र करना और लेना मालिकों के लिए है।",
    });
  if (c.kind === "offer") {
    const mine = await openJobsOf(q, auth.shopId);
    const hit =
      c.words.length === 0 ? mine : matches(mine, (j) => `${j.customer} ${j.work}`, c.words);
    const one = hit[0];
    if (!one || hit.length > 1)
      return doubt(
        !one
          ? {
              en: "No open job of yours matches. Say the customer or the work.",
              hi: "आपका कोई खुला काम नहीं मिला। ग्राहक या काम का नाम बोलिए।",
            }
          : {
              en: `Which one? ${hit
                .slice(0, 3)
                .map((j) => `${j.customer || "Job"}: ${j.work}`)
                .join("; ")}`,
              hi: `कौन सा? ${hit
                .slice(0, 3)
                .map((j) => `${j.customer || "जॉब"}: ${j.work}`)
                .join("; ")}`,
            },
      );
    try {
      await addPost(q, auth, { kind: "job_offer", job_id: one.job_id });
    } catch (err) {
      return refused(err, {
        en: "Not offered: the work text carries the customer's name. Offer it from Community with other words.",
        hi: "ऑफ़र नहीं हुआ: काम के टेक्स्ट में ग्राहक का नाम है। कम्युनिटी से दूसरे शब्दों में ऑफ़र कीजिए।",
      });
    }
    return done({ en: `Offered: ${one.work}`, hi: `ऑफ़र किया: ${one.work}` });
  }
  // take: the open offers of the other members, found by the work, the trade or who offered it (never the customer)
  const open = await q.query<{ id: number; text: string; name: string; trade: string | null }>(
    `SELECT p.id, p.text, u.name, p.trade FROM community_post p JOIN "user" u ON u.id = p.user_id
       JOIN job j ON j.id = p.job_id
      WHERE p.kind = 'job_offer' AND p.status = 'open' AND p.user_id <> $1 AND j.deleted_at IS NULL
      ORDER BY p.id DESC`,
    [auth.userId],
  );
  const hit =
    c.words.length === 0
      ? open
      : matches(open, (o) => `${o.text} ${o.trade ?? ""} ${o.name}`, c.words);
  const one = hit[0];
  if (!one || hit.length > 1)
    return doubt(
      !one
        ? {
            en: "No open offer matches. Say the work.",
            hi: "कोई खुला ऑफ़र नहीं मिला। काम का नाम बोलिए।",
          }
        : {
            en: `Which one? ${hit
              .slice(0, 3)
              .map((o) => `${o.text} (${o.name})`)
              .join("; ")}`,
            hi: `कौन सा? ${hit
              .slice(0, 3)
              .map((o) => `${o.text} (${o.name})`)
              .join("; ")}`,
          },
    );
  try {
    await takePost(q, auth, one.id);
  } catch (err) {
    return refused(err, {
      en: "Not taken: someone else has it.",
      hi: "नहीं लिया: यह किसी और के पास है।",
    });
  }
  // the customer is shown to the one who took the job, as in the Community screen
  const customer = (
    await q.query<{ name: string }>(
      "SELECT c.name FROM community_post p JOIN job j ON j.id = p.job_id JOIN customer c ON c.id = j.customer_id WHERE p.id = $1",
      [one.id],
    )
  )[0]?.name;
  return done({
    en: `You took: ${one.text}.${customer ? ` Customer: ${customer}` : ""}`,
    hi: `आपने लिया: ${one.text}।${customer ? ` ग्राहक: ${customer}` : ""}`,
  });
}

/** What the Community screen does with a sentence, or null (a job sentence as usual). */
export async function communityVoice(
  q: Db,
  auth: Auth,
  said: string,
  today: string,
): Promise<Outcome | null> {
  if (auth.role !== "technician" && communityKind(said) !== null) {
    const a = await communityAnswer(q, auth, said, today);
    if (a) return { card: { kind: "open_chat", text: said }, reply: a.reply };
  }
  const c = communityCommand(said);
  return c ? run(q, auth, c, today) : null;
}
