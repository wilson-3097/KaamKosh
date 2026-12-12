// Pure helpers of the customer page's job list: the month groups, the row chip, and what a delete would remove.
import { istDay, monthYearLocal } from "@/lib/format.js";
import { payState } from "../view.js";

/** The fields of a job summary the list reads. */
export interface ListJob {
  id: number;
  number: number;
  at: string;
  /** When the job was logged: fixed, it never moves with later updates. */
  created_at?: string;
  work: unknown;
  status: string;
  payment?: string | null;
  total?: number;
  paid?: number;
  due_amount?: number;
  overdue?: boolean;
  confirmed?: boolean;
}

export interface MonthGroup<J extends ListJob = ListJob> {
  /** "2026-12": the India month, the same day the row's date is read from. */
  key: string;
  label: string;
  jobs: J[];
}

/** The jobs in their given order (newest first), grouped by the India month of their latest activity. */
export function monthGroups<J extends ListJob>(jobs: J[], lang: string): MonthGroup<J>[] {
  const groups = new Map<string, MonthGroup<J>>();
  for (const job of jobs) {
    const key = (istDay(new Date(job.created_at || job.at)) as string).slice(0, 7);
    const group = groups.get(key) ?? {
      key,
      label: monthYearLocal(lang, job.created_at || job.at) as string,
      jobs: [],
    };
    group.jobs.push(job);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** A confirmed job cannot be deleted (the job page hides Delete for it too), so it cannot be ticked. */
export const canSelect = (job: ListJob): boolean => !job.confirmed;

/** The chip of a row: the status word until the job is completed, then how it was paid (the word alone, no amount). */
export function rowChip(
  job: ListJob,
  money: boolean,
): { key: string; tone?: { bg: string; fg: string } } {
  if (job.status !== "completed") {
    return job.overdue
      ? { key: "status.late", tone: { bg: "var(--danger-soft)", fg: "var(--danger-text)" } }
      : { key: `status.${job.status}` };
  }
  const pay = money ? payState(job) : null;
  return pay ? { key: pay.key, tone: pay.tone } : { key: "status.completed" };
}

/** Of the jobs about to go: how many had money received on them and how much (whole rupees). */
export function receivedOn(jobs: ListJob[]): { count: number; amount: number } {
  const paid = jobs.filter((job) => (job.paid ?? 0) > 0);
  return { count: paid.length, amount: paid.reduce((sum, job) => sum + (job.paid ?? 0), 0) };
}

/** The set with `id` added or taken out (a new set: state never changes in place). */
export function toggled(set: ReadonlySet<number>, id: number): Set<number> {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}
