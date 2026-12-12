import type { JobSummary } from "@kaamkosh/shared/types";
import { dayKey } from "../display.ts";
import { badRequest } from "../errors.ts";
import { addDays } from "../time.ts";

const STATUSES = ["new", "in_progress", "waiting_parts", "completed"] as const;
const PAYMENTS = ["unpaid", "partial", "paid", "due"] as const;
const PERIODS = ["today", "yesterday", "week", "month"] as const;
export const SORTS = [
  "newest",
  "oldest",
  "amount_high",
  "amount_low",
  "due_high",
  "profit_high",
  "profit_low",
] as const;
export type Sort = (typeof SORTS)[number];

/** The jobs list's filters, read from the query. Every one is optional and they combine with AND. */
export type JobFilter = {
  status: string[] | null;
  payment: (typeof PAYMENTS)[number] | null;
  assignee: string | null; // a name, "me", or "none"
  customerId: number | null;
  from: string | null;
  to: string | null;
  minAmount: number | null;
  maxAmount: number | null;
  repeat: boolean | null;
  confirmed: boolean | null;
  /** "none": jobs with no bill said (total 0). */
  bill: "none" | null;
  sort: Sort;
};

type Query = Record<string, string | undefined>;

const oneOf = <T extends string>(v: string, list: readonly T[]): T => {
  if (!list.includes(v as T)) throw badRequest();
  return v as T;
};
const day = (v: string | undefined): string | null => {
  if (v === undefined || v === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw badRequest();
  return v;
};
const amount = (v: string | undefined): number | null => {
  if (v === undefined || v === "") return null;
  if (!/^\d{1,9}$/.test(v)) throw badRequest();
  return Number(v);
};
const flag = (v: string | undefined): boolean | null => {
  if (v === undefined || v === "") return null;
  if (v === "1" || v === "true") return true;
  if (v === "0" || v === "false") return false;
  throw badRequest();
};

/** Reads and checks the filters; a value out of its set or shape is a 400. `today` is the India day. */
export function readFilter(q: Query, today: string): JobFilter {
  let from = day(q.from);
  let to = day(q.to);
  if (q.period) {
    const p = oneOf(q.period, PERIODS);
    if (p === "today") [from, to] = [today, today];
    else if (p === "yesterday") [from, to] = [addDays(today, -1), addDays(today, -1)];
    else if (p === "week") [from, to] = [addDays(today, -6), today];
    else [from, to] = [`${today.slice(0, 7)}-01`, today];
  }
  const customer = q.customer_id;
  if (customer !== undefined && !/^\d{1,9}$/.test(customer)) throw badRequest();
  const minAmount = amount(q.min_amount);
  const maxAmount = amount(q.max_amount);
  if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) throw badRequest();
  if (from !== null && to !== null && from > to) throw badRequest();
  const assignee = q.assignee?.trim() ?? "";
  if (assignee.length > 60) throw badRequest();
  return {
    status: q.status ? q.status.split(",").map((s) => oneOf(s.trim(), STATUSES)) : null,
    payment: q.payment ? oneOf(q.payment, PAYMENTS) : null,
    assignee: assignee === "" ? null : assignee,
    customerId: customer === undefined ? null : Number(customer),
    from,
    to,
    minAmount,
    maxAmount,
    repeat: flag(q.repeat),
    confirmed: flag(q.confirmed),
    bill: q.bill ? oneOf(q.bill, ["none"] as const) : null,
    sort: q.sort ? oneOf(q.sort, SORTS) : "newest",
  };
}

/** True when any filter narrows the list (the sort alone does not). */
export const narrows = (f: JobFilter): boolean =>
  Object.entries(f).some(([k, v]) => k !== "sort" && v !== null);

/** The jobs that pass every filter, in the sort asked for. `me` is the caller's name, for assignee=me. */
export function applyFilter(jobs: JobSummary[], f: JobFilter, me: string): JobSummary[] {
  const who = f.assignee === "me" ? me.toLowerCase() : f.assignee?.toLowerCase();
  const kept = jobs.filter((j) => {
    if (f.status && !f.status.includes(j.status)) return false;
    if (f.payment === "unpaid" && !(j.total > 0 && j.paid === 0)) return false;
    if (f.payment === "partial" && j.payment !== "partial") return false;
    if (f.payment === "paid" && !(j.total > 0 && j.paid >= j.total)) return false;
    if (f.payment === "due" && !j.owed) return false;
    if (who === "none" && j.assignee !== null) return false;
    if (who && who !== "none") {
      const name = `${j.assignee ?? ""} ${j.assignee_hi ?? ""}`.toLowerCase();
      if (!name.includes(who)) return false;
    }
    if (f.customerId !== null && j.customer_id !== f.customerId) return false;
    if (f.from !== null && dayKey(j.at) < f.from) return false;
    if (f.to !== null && dayKey(j.at) > f.to) return false;
    if (f.minAmount !== null && j.total < f.minAmount) return false;
    if (f.maxAmount !== null && j.total > f.maxAmount) return false;
    if (f.repeat !== null && j.is_repeat !== f.repeat) return false;
    if (f.confirmed !== null && j.confirmed !== f.confirmed) return false;
    if (f.bill === "none" && j.total > 0) return false;
    return true;
  });
  const by: Record<Sort, ((a: JobSummary, b: JobSummary) => number) | null> = {
    newest: null,
    oldest: (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id - b.id),
    amount_high: (a, b) => b.total - a.total || b.id - a.id,
    amount_low: (a, b) => a.total - b.total || b.id - a.id,
    due_high: (a, b) => b.due_amount - a.due_amount || b.id - a.id,
    // jobs with no cost said have no profit and go last, whichever way
    profit_high: (a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity) || b.id - a.id,
    profit_low: (a, b) => (a.profit ?? Infinity) - (b.profit ?? Infinity) || b.id - a.id,
  };
  const cmp = by[f.sort];
  return cmp ? [...kept].sort(cmp) : kept;
}
