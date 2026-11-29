// Profit is a loss when it is below zero: the words say "Loss", the number drops its minus and turns red.
import { money } from "@/lib/format.js";

export const isLoss = (n) => Number(n) < 0;
/** "₹900", or "₹500" for a loss of 500 (the label says it is a loss). */
export const profitMoney = (n) => money(Math.abs(Number(n) || 0));
export const LOSS_COLOR = "var(--danger-text)";
/** `key` of a profit word and its loss twin, e.g. ("job.profit", "job.loss"). */
export const profitKey = (n, profit, loss) => (isLoss(n) ? loss : profit);

/** What a customer's jobs left after their cost: null when no job has a cost said. */
export function customerProfit(jobs) {
  const costed = jobs.filter((j) => j.cost > 0 && j.profit !== null && j.profit !== undefined);
  return costed.length === 0 ? null : costed.reduce((n, j) => n + j.profit, 0);
}
