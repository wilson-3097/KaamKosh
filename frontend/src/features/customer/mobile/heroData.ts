// Pure figures of the phone customer page: the hero money, the job icon kind, the billed-by-month bars.
import { istDay } from "@/lib/format.js";
import { isLoss } from "@/lib/profit.js";
import { owedOf } from "../view.js";

export interface PageJob {
  id: number;
  status: string;
  total?: number;
  cost?: number;
  profit?: number | null;
  payment?: string | null;
  due_amount?: number;
  created_at?: string;
  at: string;
  [key: string]: unknown;
}

/** Billed, still owed, collected (billed minus owed) and the collected share 0..100 (null with nothing billed). */
export function heroMoney(jobs: PageJob[]) {
  const billed = jobs.reduce((sum, job) => sum + (job.total ?? 0), 0);
  const owed = owedOf(jobs) as number;
  const paid = Math.max(0, billed - owed);
  return { billed, owed, paid, pct: billed > 0 ? Math.round((paid / billed) * 100) : null };
}

/** The StatusIcon kind of a job row. Money-blind viewers see only open / paid (done). */
export function jobKind(
  job: PageJob,
  owner: boolean,
): "owed" | "open" | "paid" | "loss" | "nobill" {
  if (!owner) return job.status === "completed" ? "paid" : "open";
  if (!((job.total ?? 0) > 0)) return job.status === "completed" ? "nobill" : "open";
  if (job.payment !== "received" && (job.due_amount ?? 0) > 0) return "owed";
  return job.cost && isLoss(job.profit) ? "loss" : "paid";
}

/** Month bars, oldest first, last 6: `[{ key: "2026-11", total }]`. Months with nothing billed are left out. */
export function monthBars(jobs: PageJob[]): { key: string; total: number }[] {
  const by = new Map<string, number>();
  for (const job of jobs) {
    if (!((job.total ?? 0) > 0)) continue;
    const key = (istDay(new Date(job.created_at || job.at)) as string).slice(0, 7);
    by.set(key, (by.get(key) ?? 0) + (job.total ?? 0));
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([key, total]) => ({ key, total }));
}
