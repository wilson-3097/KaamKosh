// kn, bn, ta: draft, needs native review.
// Voice with a job open (screen "job" + job_id): that job is the one every spoken edit changes. This file holds the two
// things the model and the rules share: what the model is told about the open job, and the rule that a sentence which
// says the open job's own customer (spelled any way the speech service gave it) names nobody else.
import type { JobFacts, ShopDb } from "../shopdb.ts";
import { nameKey, sameLoose, sameStrict } from "./names.ts";
import type { ParseCtx, Understood } from "./types.ts";

/** What the model is told about the open job: the figures and the last things said, never more. */
export type OpenJob = {
  job_number: number;
  customer: string | null;
  vehicle: string | null;
  work: string | null;
  status: string;
  bill: number;
  received: number;
  due: number;
  parts_cost: number;
  cost_lines: { what: string; amount: number }[];
  /** The bill's lines, newest first: a figure said about one of them changes that line, never the payment. */
  bill_lines: { id: number; amount: number }[];
  received_notes: { id: number; amount: number }[];
  recent_updates: { work: string | null; amount: number | null; kind: string }[];
  /** The newest figure saved on this job, when there is one. */
  last_change: { what: "bill" | "received" | "cost"; amount: number } | null;
};

export async function openJobFacts(shop: ShopDb, jobId: number): Promise<OpenJob | null> {
  const f = await shop.jobFacts(jobId);
  if (!f) return null;
  const [s, lines, updates, bill, received, costs] = await Promise.all([
    shop.summary(jobId),
    shop.costLines(jobId),
    shop.liveUpdates(jobId),
    shop.billNotes(jobId),
    shop.receivedNotes(jobId),
    shop.costUpdates(jobId),
  ]);
  const kindOf = (id: number) =>
    bill.some((r) => r.id === id)
      ? "bill"
      : received.some((r) => r.id === id)
        ? "received"
        : costs.some((r) => r.id === id)
          ? "cost"
          : "other";
  const newest = updates.findLast((u) => u.amount !== null && kindOf(u.id) !== "other");
  return {
    job_number: f.number,
    customer: f.customer,
    vehicle: f.vehicle,
    work: f.complaint,
    status: s.status,
    bill: s.total,
    received: s.paid,
    due: s.due_amount,
    parts_cost: s.cost,
    cost_lines: lines.map((l) => ({ what: l.description, amount: l.amount })),
    bill_lines: bill,
    received_notes: received,
    recent_updates: updates.slice(-5).map((u) => ({
      work: u.work_done ?? u.diagnosis ?? u.needs ?? u.transcript,
      amount: u.amount,
      kind: kindOf(u.id),
    })),
    last_change:
      newest && newest.amount !== null
        ? { what: kindOf(newest.id) as "bill" | "received" | "cost", amount: newest.amount }
        : null,
  };
}

type Who = { name: string; spoken: string | null; aliases: readonly string[] };

// "হরিশবাবুর": the Bengali "babu" and its endings written into the name, as the Latin "Babu" already is
const GLUED_BABU = /(?<=[\p{L}\p{M}]{2})(?:বাবুর|বাবু|ಬಾಬು|பாபு)$/u;

const wordsOf = (text: string): string[] =>
  (text.match(/[\p{L}\p{M}\p{N}'’-]+/gu) ?? []).map((w) => w.replace(GLUED_BABU, ""));

/** Every one, two and three words in a row of the sentence: a name is that long at most. */
function windows(text: string): string[] {
  const w = wordsOf(text);
  const out: string[] = [];
  for (let i = 0; i < w.length; i++)
    for (let n = 1; n <= 3 && i + n <= w.length; n++) out.push(w.slice(i, i + n).join(" "));
  return out;
}

const longEnough = (s: string) => s.replace(/[^\p{L}\p{M}]/gu, "").length >= 3;

/** True when `said` is that person: strict across scripts, honorifics and case endings, loose (one letter off) when the
 * speech service gave the name as a whole in one clause. */
function is(said: string, who: Who, loose: boolean): boolean {
  if (!longEnough(said)) return false;
  const s = said.replace(GLUED_BABU, "");
  return sameStrict(s, who) || (loose && sameLoose(s, who.name));
}

/**
 * On an open job a sentence that says the job's own customer, however the speech service spelled the name, or says no
 * name, is about that job: its target is emptied, so no name matching, "Which job?" or "New job?" is ever reached. A
 * sentence that also says another customer of the shop, a job number or a plate keeps its target: it names another job.
 */
export function bindToOpenJob(
  u: Understood,
  text: string,
  page: JobFacts,
  ctx: ParseCtx,
): Understood {
  const t = u.target;
  if (!t.named || t.job_number !== null || t.plate_last4 !== null || !page.customer) return u;
  const ref = page.machine_id !== null ? `v${page.machine_id}` : `c${page.customer_id}`;
  const own = ctx.entries.find((e) => e.ref === ref);
  const mine: Who = {
    name: page.customer,
    spoken: page.customer_spoken,
    aliases: own?.customer_aliases ?? [],
  };
  const heard = windows(text);
  const said = t.customer_said;
  const itIsMine = (said !== null && is(said, mine, true)) || heard.some((h) => is(h, mine, false));
  // a customer or vehicle picked by sound alone from a word of the language itself ("এর", "er" is Iyer ji) is no name
  const picked = [t.ref, ...t.alternatives].flatMap((r) => ctx.entries.filter((e) => e.ref === r));
  const backed = picked.some((e) =>
    heard.some(
      (h) =>
        longEnough(h) &&
        ((e.customer !== null && is(h, whoOf(e.customer, e), false)) ||
          (e.vehicle !== null && is(h, whoOf(e.vehicle, null), false))),
    ),
  );
  if (!itIsMine && (picked.length === 0 || backed)) return u;
  // another customer is told by the letters said, not by sound ("বিল", bill, sounds like any "Pillai") and not by
  // customer_said, which the rules fill with the nearest customer
  const another = ctx.entries.some((e) => {
    if (e.customer === null || e.customer === page.customer) return false;
    const key = nameKey(e.customer);
    return key.length >= 3 && heard.some((h) => nameKey(h) === key);
  });
  if (another) return u;
  return {
    ...u,
    target: {
      ...t,
      named: false,
      ref: null,
      alternatives: [],
      customer_said: null,
      vehicle_said: null,
    },
  };
}

const whoOf = (name: string, e: ParseCtx["entries"][number] | null): Who => ({
  name,
  spoken: e?.customer_spoken ?? null,
  aliases: e?.customer_aliases ?? [],
});
