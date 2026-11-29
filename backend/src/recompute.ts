// A job's status, total, payment and completed time are derived from its live updates (design 6.1).
// Nothing writes those four columns by hand, so they cannot disagree with the timeline.
import type { Trade } from "@kaamkosh/shared/trades";
import type { JobStatus } from "@kaamkosh/shared/types";
import { OTHER_WORK, WORK_TYPES } from "@kaamkosh/shared/workTypes";
import type { Db } from "./db.ts";
import { findPhrase, type Phrase, phrases } from "./say/lexicon.ts";
import { tokenize } from "./say/numbers.ts";

export type LiveUpdate = {
  id: number;
  amount: number | null;
  amount_kind: "charged" | "estimate" | "total" | "payment" | "cost" | null;
  payment: "received" | "pending" | null;
  status: "in_progress" | "waiting_parts" | "completed" | null;
  created_at: string;
};

export type Derived = {
  status: JobStatus;
  total: number;
  /** Money received so far, never more than the total. */
  paid: number;
  /** The part of `paid` that came before the job was completed (an advance). */
  advance: number;
  /** "partial" when something was received but not all of the total. */
  payment: "received" | "pending" | "partial" | null;
  completed_at: string | null;
};

function lastWhere<T>(items: T[], pred: (x: T) => boolean): number {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item !== undefined && pred(item)) return i;
  }
  return -1;
}

function totalOf(updates: LiveUpdate[]): number {
  const amountOf = (u: LiveUpdate) => u.amount ?? 0;
  const lastTotal = lastWhere(updates, (u) => u.amount_kind === "total" && u.amount !== null);
  const charged = (from: number) =>
    updates
      .slice(from)
      .filter((u) => u.amount_kind === "charged")
      .reduce((sum, u) => sum + amountOf(u), 0);
  if (lastTotal >= 0) return amountOf(updates[lastTotal] as LiveUpdate) + charged(lastTotal + 1);
  if (updates.some((u) => u.amount_kind === "charged")) return charged(0);
  // No bill was said, only money notes. "1500 baaki" is what is still owed at that moment, so the bill is what came
  // in before it plus that; money received is never more than the bill ("500 mile", then "300 aur mile" is 800).
  const note = (u: LiveUpdate) => u.amount_kind === "payment" && u.amount !== null;
  const cameIn = (list: LiveUpdate[]) =>
    list.filter((u) => note(u) && u.payment === "received").reduce((n, u) => n + amountOf(u), 0);
  const owed = lastWhere(updates, (u) => note(u) && u.payment === "pending");
  if (owed >= 0)
    return Math.max(
      cameIn(updates.slice(0, owed)) + amountOf(updates[owed] as LiveUpdate),
      cameIn(updates),
    );
  if (cameIn(updates) > 0) return cameIn(updates);
  const lastPayment = lastWhere(updates, note);
  return lastPayment >= 0 ? amountOf(updates[lastPayment] as LiveUpdate) : 0;
}

/** `updates` are the live ones, oldest first by id. An estimate and a cost never count. */
export function deriveJob(updates: LiveUpdate[]): Derived {
  const withStatus = updates.filter((u) => u.status !== null);
  const newest = withStatus[withStatus.length - 1];
  const status: JobStatus = newest?.status ?? (updates.length === 0 ? "new" : "in_progress");

  let completedAt: string | null = null;
  if (status === "completed") {
    // The update that last moved the job to completed: the first of the trailing run of completed ones.
    let i = withStatus.length - 1;
    while (i > 0 && withStatus[i - 1]?.status === "completed") i--;
    completedAt = withStatus[i]?.created_at ?? null;
  }

  const lastPayment = lastWhere(updates, (u) => u.payment !== null);
  const total = totalOf(updates);
  let payment: Derived["payment"] =
    lastPayment >= 0 ? ((updates[lastPayment] as LiveUpdate).payment ?? null) : null;
  // What was received: each "received" update with an amount counts that amount; one with none ("paise mil gaye")
  // settles the whole total. Never more than the total.
  const received = updates.filter(
    (u) => u.payment === "received" && u.amount_kind !== "estimate" && u.amount_kind !== "cost",
  );
  // "paise mil gaye" with no amount settles the bill as it stood then; work added after it is not covered
  const settledAt = lastWhere(updates, (u) => u.payment === "received" && u.amount === null);
  const settledTotal = settledAt >= 0 ? totalOf(updates.slice(0, settledAt + 1)) : 0;
  const sum = (list: LiveUpdate[]) => list.reduce((n, u) => n + (u.amount ?? 0), 0);
  const paid =
    payment === "received" || settledAt >= 0
      ? total > 0
        ? Math.min(total, Math.max(sum(received), settledTotal))
        : 0
      : Math.min(total, sum(received));
  const done = withStatus.find((u) => u.status === "completed");
  const advance = Math.min(paid, sum(received.filter((u) => done === undefined || u.id < done.id)));
  // Money received that is less than the total, with the job's last word not "pending": a part payment.
  if (payment === "received" && total > 0 && paid < total) payment = "partial";
  return { status, total, paid, advance, payment, completed_at: completedAt };
}

// Each trade's work types with their words as token phrases, built once.
const TYPE_PHRASES = new Map<string, { id: string; words: Phrase[] }[]>(
  Object.entries(WORK_TYPES).map(([trade, list]) => [
    trade,
    list.map((t) => ({ id: t.id, words: phrases(t.latin, t.deva) })),
  ]),
);

/** Design 6.7: the first type in list order whose word appears in the texts, else "other". No model involved. */
export function workTypeOf(trade: Trade | string, texts: (string | null)[]): string {
  const tokens = tokenize(texts.filter((t) => t).join(" . ")).tokens;
  const hit = (TYPE_PHRASES.get(trade) ?? []).find((t) => findPhrase(tokens, t.words) !== null);
  return hit?.id ?? OTHER_WORK;
}

/** Re-derives the four columns and the work type from the live updates. A job no longer completed loses its OK. */
export async function recomputeJob(db: Db, jobId: number): Promise<void> {
  const updates = await db.query<
    LiveUpdate & { diagnosis: string | null; work_done: string | null }
  >(
    `SELECT id, amount, amount_kind, payment, status, created_at, diagnosis, work_done
       FROM job_update WHERE job_id = $1 AND deleted_at IS NULL ORDER BY id`,
    [jobId],
  );
  const job = (
    await db.query<{ complaint: string | null; trade: string }>(
      "SELECT j.complaint, s.trade FROM job j JOIN shop s ON s.id = j.shop_id WHERE j.id = $1",
      [jobId],
    )
  )[0];
  const d = deriveJob(updates);
  const workType = workTypeOf(job?.trade ?? "general", [
    job?.complaint ?? null,
    ...updates.flatMap((u) => [u.diagnosis, u.work_done]),
  ]);
  await db.query(
    `UPDATE job SET status = $2, total = $3, payment = $4, completed_at = $5, work_type = $6, paid = $7, advance = $8,
            confirmed_by = CASE WHEN $2 = 'completed' THEN confirmed_by END,
            confirmed_at = CASE WHEN $2 = 'completed' THEN confirmed_at END
      WHERE id = $1`,
    [jobId, d.status, d.total, d.payment, d.completed_at, workType, d.paid, d.advance],
  );
}
