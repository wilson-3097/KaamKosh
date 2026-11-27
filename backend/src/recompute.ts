// A job's status, total, payment and completed time are derived from its live updates (design 6.1).
// Nothing writes those four columns by hand, so they cannot disagree with the timeline.
import type { JobStatus } from "@kaamkosh/shared/types";
import type { Db } from "./db.ts";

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
  payment: "received" | "pending" | null;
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
  const lastPayment = lastWhere(updates, (u) => u.amount_kind === "payment" && u.amount !== null);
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
  return {
    status,
    total: totalOf(updates),
    payment: lastPayment >= 0 ? ((updates[lastPayment] as LiveUpdate).payment ?? null) : null,
    completed_at: completedAt,
  };
}

/** Re-derives the four columns from the live updates. A job no longer completed loses its OK. */
export async function recomputeJob(db: Db, jobId: number): Promise<void> {
  const updates = await db.query<LiveUpdate>(
    `SELECT id, amount, amount_kind, payment, status, created_at
       FROM job_update WHERE job_id = $1 AND deleted_at IS NULL ORDER BY id`,
    [jobId],
  );
  const d = deriveJob(updates);
  await db.query(
    `UPDATE job SET status = $2, total = $3, payment = $4, completed_at = $5,
            confirmed_by = CASE WHEN $2 = 'completed' THEN confirmed_by END,
            confirmed_at = CASE WHEN $2 = 'completed' THEN confirmed_at END
      WHERE id = $1`,
    [jobId, d.status, d.total, d.payment, d.completed_at],
  );
}
