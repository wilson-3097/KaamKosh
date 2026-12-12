import { dayDiff } from "@/lib/format.js";
import type { Job } from "../soloShared.tsx";

/** Earned per India day for the last `days` days, oldest first: the totals of jobs finished that day. (The API sends no per-day money.) */
export function dailyEarned(jobs: Job[], now: Date, days = 12): number[] {
  const out = new Array<number>(days).fill(0);
  for (const job of jobs) {
    if (!job.completed_at) continue;
    const ago = -dayDiff(job.completed_at as never, now);
    if (ago >= 0 && ago < days) out[days - 1 - ago] += job.total ?? 0;
  }
  return out;
}
