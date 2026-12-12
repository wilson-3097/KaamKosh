// The conversation of the Home and Jobs mic: a sentence that was not understood, asked about, or saved with its
// amount unclear stays as context for the next one, so "tv theek karne ke 500" after "Dubey ji ka TV theek kiya"
// (not understood, or "Who is this job for?") is read as one job of Dubey ji. Kept per session (one user, one device),
// for CARRY_MS, and dropped by any clean save, a cancel, a stop, an undo or a sentence about something else.

import { RECENT_MS } from "../config.ts";
import type { Db } from "../db.ts";
import { sayingYes } from "./answer.ts";
import { sameLoose } from "./names.ts";
import { findAmounts, findCosts, parse } from "./parser.ts";
import type { ParseCtx, Understood } from "./types.ts";

export const CARRY_MS = RECENT_MS;
/** At most this many earlier sentences are read with the new one. */
export const CARRY_TURNS = 2;

export type Carry = {
  at: string;
  /** The client_id of the turn that left it: a follow-up's `prev_turn` must name it. */
  client_id: string;
  /** The earlier sentences of this conversation that were not saved (or saved with an unclear amount), oldest first. */
  texts: string[];
  /** What the app answered or asked, in English: context for the model. */
  asked: string | null;
  /** A save whose amount was not clear (no amount, two amounts): the figure said next sets that job's bill. */
  job_id?: number;
};

/** The session's conversation, or null once older than CARRY_MS. */
export async function readCarry(db: Db, sessionId: string, now: Date): Promise<Carry | null> {
  const rows = await db.query<{ c: Carry | null }>(
    "SELECT context -> 'carry' AS c FROM session WHERE id = $1",
    [sessionId],
  );
  const c = rows[0]?.c;
  return c && now.getTime() - new Date(c.at).getTime() < CARRY_MS ? c : null;
}

/**
 * The carry a follow-up reads. A `prev_turn` the app sends must be the turn that left the carry; when the carry is gone
 * (another sentence ran in between) a recent unclear turn of this same session is read from the request log instead.
 * The app's `prev_transcript` is never trusted: only the words this server heard and stored are read.
 */
export async function carryFor(
  db: Db,
  sessionId: string,
  now: Date,
  prevTurn: string | undefined,
): Promise<Carry | null> {
  const c = await readCarry(db, sessionId, now);
  if (prevTurn === undefined || c?.client_id === prevTurn) return c;
  const row = (
    await db.query<{
      transcript: string | null;
      created_at: string | Date;
      outcome: string | null;
    }>(
      "SELECT transcript, created_at, outcome FROM request_log WHERE session_id = $1 AND client_id = $2 AND route = 'say'",
      [sessionId, prevTurn],
    )
  )[0];
  if (!row?.transcript || (row.outcome !== "error" && row.outcome !== "question")) return null;
  const at = new Date(row.created_at);
  if (now.getTime() - at.getTime() >= CARRY_MS) return null;
  return { at: at.toISOString(), client_id: prevTurn, texts: [row.transcript], asked: null };
}

const NAHI_START = /^\s*(?:(?:nahi|nahin|nhi|na|no|नहीं|नही)(?![\p{L}])[\s,.!।]*)+/iu;

const NAHI_ONLY = /^\s*(?:nahi|nahin|nhi|no|नहीं|नही)[\s,.!।]*$/iu;

const MERGES = new Set(["unknown", "update_job", "new_job", "correct"]);

// the money word said with a figure goes with it: a "bill" left with no figure reads as an amount with no place
const LABEL = "(?:bill|total|kul|amount|rate|rs\\.?|rupaye|rupees|rupay|₹|बिल|टोटल|कुल|रुपये)";
/** A figure said as its own word, with its money word, wherever it stands in the text. */
const without = (text: string, values: number[]): string =>
  values.reduce(
    (t, v) =>
      t.replace(
        new RegExp(
          `(?:${LABEL}\\s*)?(?<![\\d,.])${v}(?![\\d,.]*\\d)(?:\\s*(?:rs\\.?|rupaye|rupees|rupay|रुपये)(?![\\p{L}]))?`,
          "giu",
        ),
        " ",
      ),
    text,
  );

/**
 * The earlier sentences and the new one as one text, the new one last. A figure the new sentence says again replaces
 * the earlier one: an amount said now drops the earlier amounts, a parts cost said now the earlier costs.
 */
export function joinTurns(earlier: string[], text: string, ctx: ParseCtx): string {
  const amountsNow = findAmounts(text, ctx).length > 0;
  const costsNow = findCosts(text, ctx).length > 0;
  const old = earlier
    .filter((t) => t !== text)
    .map((t) => {
      const costs = findCosts(t, ctx);
      const amounts = findAmounts(t, ctx).filter((v) => !costs.includes(v));
      return without(without(t, amountsNow ? amounts : []), costsNow ? costs : [])
        .replace(/\s+/gu, " ")
        .replace(/\s+([,.।])/gu, "$1")
        .replace(/\s*([,.।])(?:\s*[,.।])+/gu, "$1")
        .replace(/[\s,.।]+$/u, "")
        .trim();
    })
    .filter((t) => t !== "");
  // "nahi, 1000": the "nahi" took back the earlier figure, which is gone from the text; left in, it takes back the new one
  const now = old.length > 0 ? text.replace(NAHI_START, "") || text : text;
  return [...old, now].join(". ");
}

const named = (t: Understood["target"]) =>
  t.named || t.ref !== null || t.job_number !== null || t.customer_said !== null;

/** Two targets that are surely not the same customer or vehicle. */
function another(a: Understood["target"], b: Understood["target"]): boolean {
  if (!named(a) || !named(b)) return false;
  if (a.ref !== null && b.ref !== null) return a.ref !== b.ref;
  if (a.job_number !== null && b.job_number !== null) return a.job_number !== b.job_number;
  const x = a.customer_said ?? a.vehicle_said;
  const y = b.customer_said ?? b.vehicle_said;
  return x !== null && y !== null && !sameLoose(x.split(/\s+/u)[0] ?? x, y.split(/\s+/u)[0] ?? y);
}

/** Is the new reading a part of the earlier conversation, rather than a sentence about something else? */
export function continues(now: Understood, earlier: Understood, nameAsked = false): boolean {
  // "Naya job, ..." said now opens a job of its own: never read with what was said before
  if (!MERGES.has(now.intent) || now.intent === "new_job") return false;
  // "Did you mean Rane ji?" answered "nahi, Nair ji": the name is swapped, the work and the money said stay
  if (nameAsked && named(now.target)) return true;
  // "nahi 600": a figure for the sentence just asked about; a corrected status or text stays a correction
  if (now.intent === "correct" && !["amount", "parts_cost"].includes(now.correct?.field ?? ""))
    return false;
  return !another(now.target, earlier.target);
}

/**
 * The new reading first; what it leaves out comes from the whole conversation read as one text (`whole`). The money
 * is taken as a group: an amount said now keeps its own payment and kind.
 */
export function fillFrom(now: Understood, whole: Understood): Understood {
  const u = structuredClone(now);
  const f = u.fields;
  const w = whole.fields;
  if (u.intent === "correct" && u.correct && typeof u.correct.value === "number") {
    if (u.correct.field === "amount") f.amount = u.correct.value;
    if (u.correct.field === "parts_cost") f.parts_cost = u.correct.value;
  }
  u.correct = null;
  if (u.intent !== "update_job" && u.intent !== "new_job")
    u.intent = whole.intent === "new_job" ? "new_job" : "update_job";
  if (!named(u.target)) u.target = structuredClone(whole.target);
  for (const k of ["complaint", "diagnosis", "work_done", "needs", "status", "due"] as const)
    if (f[k] === null) (f as Record<string, unknown>)[k] = w[k];
  if (f.assignee_said === null) f.assignee_said = w.assignee_said;
  if (f.parts.length === 0) f.parts = [...w.parts];
  if (f.amount === null && u.paid_now === undefined && u.discount === undefined) {
    f.amount = w.amount;
    f.amount_kind = w.amount_kind;
    f.payment = f.payment ?? w.payment;
    for (const k of ["paid_now", "discount", "items", "amount_unclear", "due_only"] as const)
      if (whole[k] !== undefined) (u as Record<string, unknown>)[k] = structuredClone(whole[k]);
  }
  if (f.parts_cost === null && !u.cost_items?.length) {
    f.parts_cost = w.parts_cost;
    if (whole.cost_items) u.cost_items = structuredClone(whole.cost_items);
  }
  // a figure said now answers the money question: it is not asked again
  const newFigure =
    now.fields.amount !== null || now.fields.parts_cost !== null || now.correct !== null;
  if (u.money_ask === undefined && whole.money_ask && !newFigure) u.money_ask = whole.money_ask;
  return u;
}

/** The new reading with the conversation filled in, and the text the checks hold it to; null when it starts anew. */
export function withCarry(
  now: Understood,
  carry: Carry,
  text: string,
  ctx: ParseCtx,
): { u: Understood; text: string } | null {
  const earlier = carry.texts.filter((t) => t !== text);
  // a bare "haan" or "nahi" adds nothing: run again with the earlier words, it would ask the same question again
  if (earlier.length === 0 || sayingYes(text) || NAHI_ONLY.test(text)) return null;
  const nameAsked = /^(?:Did you mean|Who is this job for)/u.test(carry.asked ?? "");
  if (!continues(now, parse(earlier.join(". "), ctx), nameAsked)) return null;
  const joined = joinTurns(earlier, text, ctx);
  const whole = parse(joined, ctx);
  // "asdf qwer": a sentence that changes no name, figure or status in the reading only repeats the earlier answer, so it is read alone
  if (now.intent === "unknown" && !named(now.target)) {
    const before = parse(earlier.join(". "), ctx);
    const same = (x: Understood) => {
      const f = x.fields;
      return JSON.stringify([
        x.intent,
        x.target,
        f.amount,
        f.parts_cost,
        f.payment,
        f.status,
        f.due,
      ]);
    };
    if (same(whole) === same(before)) return null;
  }
  return { u: fillFrom(now, whole), text: joined };
}
