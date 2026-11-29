// The mock's jobs list: every filter of the real API (api_completion.md sections 23 and 32),
// the tab counts of the whole shop, and the rows grouped by India day.

import { clock24, dayDiff, dayHeader, dueLabel, istDay, money } from "@/lib/format.js";
import { apiError } from "../errors.js";
import { AMOUNT_SORTS, PAYMENTS, PERIODS, SORTS, STATUSES, TABS } from "../filters.js";
import { dayPlus } from "./db.js";
import { listJobs } from "./views.js";

const L = (hi, en) => ({ hi, en });

const STATUS_LABEL = {
  new: L("नया", "New"),
  in_progress: L("काम चालू", "In progress"),
  waiting_parts: L("पार्ट्स का इंतज़ार", "Waiting for parts"),
  completed: L("Complete", "Completed"),
};
const PAYMENT_LABEL = {
  received: L("मिल गया", "Paid"),
  pending: L("बाकी", "Pending"),
  partial: L("कुछ मिला", "Part paid"),
};

/**
 * The display strings of a job row, as the real API sends them (`JobSummary.labels`).
 * @param {import("../types.js").JobSummary} job
 * @param {Date} now
 */
export function labelsOf(job, now) {
  const lang = (name) => (name === "hi" ? "hi" : "en");
  const both = (make) => L(make(lang("hi")), make(lang("en")));
  const titleName = (hi) =>
    [hi ? job.customer_hi : job.customer, hi ? job.vehicle_hi : job.vehicle]
      .filter(Boolean)
      .join(" · ");
  return {
    total: money(job.total),
    paid: money(job.paid),
    due_amount: money(job.due_amount),
    day: both((l) => dayHeader(l, job.at, now)),
    time: clock24(job.at),
    due: job.due ? both((l) => dueLabel(l, job.due, now)) : null,
    status: STATUS_LABEL[job.status],
    payment: job.payment ? (PAYMENT_LABEL[job.payment] ?? null) : null,
    late: job.overdue ? L("देर", "Late") : null,
    title: L(`${job.number} ${titleName(true)}`.trim(), `${job.number} ${titleName(false)}`.trim()),
  };
}

const byNewest = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.id - a.id);

/** Whether a row belongs to a tab. */
function inTab(job, tab, today, me) {
  switch (tab) {
    case "open":
      return job.status !== "completed";
    case "new":
    case "in_progress":
    case "waiting_parts":
      return job.status === tab;
    case "late":
      return job.overdue;
    case "completed_today":
      return Boolean(job.completed_at) && istDay(job.completed_at) === today;
    case "pending":
      return job.due_amount > 0 && (job.status === "completed" || job.payment === "pending");
    case "this_week":
      return dayDiff(job.at, new Date(`${today}T05:30:00Z`)) >= -6;
    case "mine":
      return job.status !== "completed" && job.assignee === me;
    default:
      return true;
  }
}

/** The India days a period names: [from, to]. */
function periodRange(period, today) {
  if (period === "today") return [today, today];
  if (period === "yesterday") return [dayPlus(today, -1), dayPlus(today, -1)];
  if (period === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    return [dayPlus(today, -((weekday + 6) % 7)), today];
  }
  return [`${today.slice(0, 7)}-01`, today];
}

function textOf(job) {
  return [
    job.customer,
    job.customer_hi,
    job.vehicle,
    job.vehicle_hi,
    job.plate_last4,
    job.number,
    job.work?.en,
    job.work?.hi,
  ]
    .filter((x) => x !== null && x !== undefined)
    .join(" ")
    .toLowerCase();
}

const whole = (text) => /^\d{1,9}$/.test(String(text));

/**
 * Read a filter object as the real API reads its query: a bad value is a 400.
 * @param {Record<string, unknown>} raw
 */
function check(raw) {
  const f = raw ?? {};
  const bad = () => apiError("bad_request");
  if (f.tab !== undefined && !TABS.includes(f.tab)) throw bad();
  if (f.q !== undefined && String(f.q).length > 100) throw bad();
  for (const status of f.status ?? []) if (!STATUSES.includes(status)) throw bad();
  if (f.payment !== undefined && !PAYMENTS.includes(f.payment)) throw bad();
  if (f.period !== undefined && !PERIODS.includes(f.period)) throw bad();
  if (f.customer_id !== undefined && !(Number.isInteger(f.customer_id) && f.customer_id > 0)) {
    throw bad();
  }
  for (const key of ["min_amount", "max_amount"]) {
    if (f[key] !== undefined && !whole(f[key])) throw bad();
  }
  if (f.sort !== undefined && !SORTS.includes(f.sort)) throw bad();
  return f;
}

/**
 * The jobs list: `{ jobs, counts, groups }` for the caller's shop.
 * @param {object} db
 * @param {object} shop
 * @param {{ today: string, now: Date, userName: string }} at
 * @param {Record<string, unknown>} [filters]
 */
export function jobList(db, shop, at, filters) {
  const f = check(filters);
  const all = listJobs(db, shop, at.today).map((job) => ({
    ...job,
    labels: labelsOf(job, at.now),
  }));
  const counts = Object.fromEntries(
    TABS.map((tab) => [tab, all.filter((job) => inTab(job, tab, at.today, at.userName)).length]),
  );
  const words = String(f.q ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const [from, to] = f.period
    ? periodRange(f.period, at.today)
    : f.from && f.to
      ? [f.from, f.to]
      : [null, null];

  const rows = all.filter((job) => {
    if (f.tab && !inTab(job, f.tab, at.today, at.userName)) return false;
    if (words.length > 0 && !words.every((word) => textOf(job).includes(word))) return false;
    if (f.status?.length > 0 && !f.status.includes(job.status)) return false;
    if (f.payment) {
      const unpaid = job.payment !== "received" && job.payment !== "partial" && job.paid === 0;
      if (f.payment === "unpaid" && !unpaid) return false;
      if (f.payment === "partial" && job.payment !== "partial") return false;
      if (f.payment === "paid" && job.payment !== "received") return false;
      if (f.payment === "due" && !(job.due_amount > 0)) return false;
    }
    if (f.assignee) {
      const name = f.assignee === "me" ? at.userName : f.assignee;
      if (f.assignee === "none") {
        if (job.assignee) return false;
      } else if ((job.assignee ?? "").toLowerCase() !== String(name).toLowerCase()) {
        return false;
      }
    }
    if (f.customer_id !== undefined && job.customer_id !== f.customer_id) return false;
    if (from && (istDay(job.at) < from || istDay(job.at) > to)) return false;
    if (f.min_amount !== undefined && job.total < f.min_amount) return false;
    if (f.max_amount !== undefined && job.total > f.max_amount) return false;
    if (f.repeat !== undefined && job.is_repeat !== f.repeat) return false;
    if (f.confirmed !== undefined && job.confirmed !== f.confirmed) return false;
    return true;
  });

  const sort = f.sort ?? "newest";
  if (sort === "oldest") rows.sort((a, b) => -byNewest(a, b));
  else if (sort === "amount_high") rows.sort((a, b) => b.total - a.total || byNewest(a, b));
  else if (sort === "amount_low") rows.sort((a, b) => a.total - b.total || byNewest(a, b));
  else if (sort === "due_high") rows.sort((a, b) => b.due_amount - a.due_amount || byNewest(a, b));
  else if (sort === "profit_high")
    rows.sort((a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity) || byNewest(a, b));
  else if (sort === "profit_low")
    rows.sort((a, b) => (a.profit ?? Infinity) - (b.profit ?? Infinity) || byNewest(a, b));

  let groups;
  if (AMOUNT_SORTS.includes(sort)) {
    groups = rows.length > 0 ? [{ day: "", label: L("", ""), ids: rows.map((job) => job.id) }] : [];
  } else {
    groups = [];
    for (const job of rows) {
      const day = istDay(job.at);
      let group = groups.find((g) => g.day === day);
      if (!group) {
        group = {
          day,
          label: L(dayHeader("hi", job.at, at.now), dayHeader("en", job.at, at.now)),
          ids: [],
        };
        groups.push(group);
      }
      group.ids.push(job.id);
    }
    groups.sort((a, b) =>
      sort === "oldest" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day),
    );
  }
  return { jobs: rows, counts, groups };
}
