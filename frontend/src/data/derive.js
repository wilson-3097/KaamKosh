// What the screens show that the API does not send, worked out from what it does send.
// Pure functions: no hooks, no clock of their own (`now` is passed in), nothing is changed.
// Paid or unpaid is always read from `payment`, never from `due_amount > 0`: the money columns
// of an older database are stale.

import { istDay } from "@/lib/format.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const timeOf = (job) => Date.parse(job.at) || 0;
const newestFirst = (a, b) => timeOf(b) - timeOf(a) || b.id - a.id;
const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);

/** The day `n` days after `day` ("YYYY-MM-DD"). */
function dayPlus(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the India week that `now` is in, "YYYY-MM-DD". */
function mondayOf(now) {
  const day = istDay(now);
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return dayPlus(day, -((weekday + 6) % 7));
}

/** Whether `text` has every word of the question `q` (case does not matter; blank matches all). */
function matches(q, fields) {
  const words = String(q ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fields
    .filter((field) => field !== null && field !== undefined)
    .map((field) => String(field).toLowerCase())
    .join(" ");
  return words.every((word) => haystack.includes(word));
}

// ---- Money ------------------------------------------------------------------------------------

/** What a job still owes: the server's balance (due_amount), else the whole bill. */
export const owedOf = (job) => job.due_amount ?? job.total ?? 0;

/** Money is owed on this job: the server's one rule (`owed`); a job from an older reply falls back to its mark. */
export const isOwed = (job) => job.owed ?? (job.payment === "pending" || job.payment === "partial");

/**
 * The jobs that still wait for money (pending or part paid), newest first; total is what is owed.
 * @param {import("@/api/types.js").JobSummary[]} jobs
 * @returns {{ jobs: import("@/api/types.js").JobSummary[], total: number, count: number }}
 */
export function pendingOf(jobs) {
  const owing = (jobs ?? []).filter(isOwed).sort(newestFirst);
  return { jobs: owing, total: sum(owing, owedOf), count: owing.length };
}

/**
 * The jobs cut into one row per customer (a job with no customer is a row of its own), newest
 * row first. `bill` is the sum of the totals, `left` what is still owed, `oldestOwedDay` the
 * India day of the oldest owing job (null when nothing is owed).
 * @param {import("@/api/types.js").JobSummary[]} jobs
 * @returns {{ key: string, customer_id: number | null, latest: import("@/api/types.js").JobSummary, jobs: import("@/api/types.js").JobSummary[], count: number, bill: number, left: number, oldestOwedDay: string | null }[]}
 */
export function groupByCustomer(jobs) {
  const groups = new Map();
  for (const job of jobs ?? []) {
    const key = job.customer_id == null ? `job-${job.id}` : `customer-${job.customer_id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(job);
  }
  return [...groups]
    .map(([key, list]) => {
      const sorted = [...list].sort(newestFirst);
      const owing = sorted.filter(isOwed);
      const oldest = owing.at(-1);
      return {
        key,
        customer_id: sorted[0].customer_id ?? null,
        latest: sorted[0],
        jobs: sorted,
        count: sorted.length,
        bill: sum(sorted, (job) => job.total ?? 0),
        left: sum(owing, owedOf),
        oldestOwedDay: oldest ? istDay(oldest.at) : null,
      };
    })
    .sort((a, b) => newestFirst(a.latest, b.latest));
}

// ---- A solo worker's jobs ---------------------------------------------------------------------

/**
 * Jobs cut into India days, the newest day first and the newest job first inside a day. The list
 * comes in the order the jobs were made, but `at` is a job's latest activity (a payment taken
 * today on last week's job), so a copy is put in order first: one day is then one group.
 * @returns {{ day: string, at: string, jobs: import("@/api/types.js").JobSummary[] }[]}
 */
export function soloDays(jobs) {
  const groups = [];
  for (const job of [...(jobs ?? [])].sort(newestFirst)) {
    const day = istDay(job.at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.jobs.push(job);
    else groups.push({ day, at: job.at, jobs: [job] });
  }
  return groups;
}

const SOLO_TESTS = {
  all: () => true,
  pending: (job) => job.payment === "pending",
};

/** The counts of the three filters: All, Pending and This week (Monday to today, India time). */
export function soloFilters(jobs, now = new Date()) {
  const list = jobs ?? [];
  const monday = mondayOf(now);
  return {
    all: list.length,
    pending: list.filter(SOLO_TESTS.pending).length,
    week: list.filter((job) => istDay(job.at) >= monday).length,
  };
}

/**
 * The jobs a filter ("all", "pending" or "week") and a search leave, in the order given.
 * The search matches the customer (either script), the work and the job number.
 */
export function filterSolo(jobs, filter, q = "", now = new Date()) {
  const monday = mondayOf(now);
  const test =
    filter === "week" ? (job) => istDay(job.at) >= monday : (SOLO_TESTS[filter] ?? SOLO_TESTS.all);
  return (jobs ?? []).filter(
    (job) =>
      test(job) &&
      matches(q, [job.customer, job.customer_hi, job.work?.en, job.work?.hi, job.number]),
  );
}

// ---- A shop's jobs ----------------------------------------------------------------------------

const isOpen = (job) => job.status !== "completed";
const doneToday = (job, now) =>
  job.status === "completed" &&
  Boolean(job.completed_at) &&
  istDay(job.completed_at) === istDay(now);

/** The tabs of the shop's list and board, by id, each with its test. */
const SHOP_TESTS = {
  open: (job) => isOpen(job),
  new: (job) => job.status === "new",
  in_progress: (job) => job.status === "in_progress",
  waiting_parts: (job) => job.status === "waiting_parts",
  late: (job) => job.overdue === true,
  awaiting_ok: (job) => job.status === "completed" && !job.confirmed,
  completed_today: (job, now) => doneToday(job, now),
};

/** The counts of the six tabs: Open, New, In progress, Waiting for parts, Late, Completed today. */
export function shopTabs(jobs, now = new Date()) {
  const list = jobs ?? [];
  const out = {};
  for (const [id, test] of Object.entries(SHOP_TESTS)) {
    out[id] = list.filter((job) => test(job, now)).length;
  }
  return out;
}

/** The jobs of one tab (`open`, `new`, `in_progress`, `waiting_parts`, `late`, `completed_today`)
 * that a search leaves, in the order the API sent them. The search matches the customer, the
 * vehicle, the plate's last four and the job number. */
export function filterShop(jobs, tab, q = "", now = new Date()) {
  const test = SHOP_TESTS[tab] ?? SHOP_TESTS.open;
  return (jobs ?? []).filter(
    (job) =>
      test(job, now) &&
      matches(q, [
        job.customer,
        job.customer_hi,
        job.vehicle,
        job.vehicle_hi,
        job.plate_last4,
        job.number,
      ]),
  );
}

/** The four columns of the board, in the API's order: New, In progress, Waiting for parts, Completed today. */
export function boardColumns(jobs, now = new Date()) {
  const list = jobs ?? [];
  return ["new", "in_progress", "waiting_parts", "completed_today"].map((id) => ({
    id,
    jobs: list.filter((job) => SHOP_TESTS[id](job, now)),
  }));
}

/** The open jobs of a technician's list. The server sends a technician only the jobs they are involved in. */
export function withYou(jobs) {
  return (jobs ?? []).filter(isOpen);
}

// ---- One job ----------------------------------------------------------------------------------

/**
 * The cost requests that wait for the manager's answer, across the details of several jobs:
 * timeline items of kind "cost_request" with no decision, not removed.
 * @param {(import("@/api/types.js").JobDetail | null | undefined)[]} details
 */
export function costRequestsOf(details) {
  const out = [];
  for (const detail of details ?? []) {
    if (!detail?.job) continue;
    for (const item of detail.timeline ?? []) {
      if (item.kind !== "cost_request" || item.decision !== null || item.deleted_at) continue;
      out.push({
        updateId: item.id,
        job: detail.job,
        author: item.author,
        author_hi: item.author_hi,
        at: item.at,
        text: item.text,
        amount: item.amount,
      });
    }
  }
  return out;
}

/**
 * A job's timeline, oldest first by `at`. The first entry is "Opened the job card" (the API sends
 * no creator, so it carries a time only: the first update's, or the job's own `at` with none); the
 * manager's confirmation, when there is one, comes last. Removed updates stay only when
 * `showRemoved` is true. Items of the API keep `kind` "update" or "cost_request"; the two added
 * entries have kind "opened" and "confirmed".
 * @param {import("@/api/types.js").JobDetail} detail
 * @param {{ showRemoved?: boolean }} [options]
 */
export function timelineOf(detail, { showRemoved = true } = {}) {
  const job = detail?.job;
  const all = [...(detail?.timeline ?? [])].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id,
  );
  const shown = showRemoved ? all : all.filter((item) => !item.deleted_at);
  // With no live update left, the card was opened at the job's own time (or earlier, when a removed
  // update is older): the time of a removed update is not when the job was opened.
  const live = all.filter((item) => !item.deleted_at);
  let openedAt = all[0]?.at ?? job?.at ?? null;
  if (live.length === 0 && job?.at) {
    openedAt = all[0] && Date.parse(all[0].at) < Date.parse(job.at) ? all[0].at : job.at;
  }
  const out = [{ kind: "opened", id: "opened", at: openedAt }, ...shown];
  if (job?.confirmed) {
    out.push({
      kind: "confirmed",
      id: "confirmed",
      at: job.confirmed_at,
      by: job.confirmed_by,
      by_hi: job.confirmed_by_hi,
    });
  }
  return out;
}

/**
 * The rows of the web Money card, in order, each present only when there is something to show:
 * the estimate (never added to the total), what was charged (with the amount before a correction),
 * the payment and the total.
 * @param {import("@/api/types.js").JobDetail} detail
 * @returns {{ id: "estimate" | "charged" | "payment" | "total", amount: number, old: number | null, state: "not_added" | "received" | "pending" | null }[]}
 */
export function moneyRows(detail) {
  const job = detail?.job;
  if (!job) return [];
  const live = [...(detail.timeline ?? [])]
    .filter((item) => !item.deleted_at && item.amount !== null)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id);
  const newest = (kind) => live.find((item) => item.amount_kind === kind);
  const estimate = newest("estimate");
  const charged = newest("charged");
  const rows = [];
  if (estimate)
    rows.push({ id: "estimate", amount: estimate.amount, old: null, state: "not_added" });
  if (charged) {
    rows.push({
      id: "charged",
      amount: charged.amount,
      old: charged.old_amount ?? null,
      state: null,
    });
  }
  if (job.payment === "received" || job.payment === "pending") {
    rows.push({ id: "payment", amount: job.total, old: null, state: job.payment });
  }
  // A total of 0 with nothing charged is "no amount yet", not a charge of zero.
  if (job.total !== 0 || charged) {
    rows.push({ id: "total", amount: job.total, old: null, state: null });
  }
  return rows;
}

// ---- The passport and the bars of Hisaab ------------------------------------------------------

/**
 * What the passport page counts that the API does not send: the rows the employer attested, and
 * the time of the oldest row.
 * @param {import("@/api/types.js").Passport} passport
 */
export function passportFacts(passport) {
  const rows = passport?.rows ?? [];
  const oldest = rows.reduce(
    (found, row) => (found === null || Date.parse(row.at) < Date.parse(found) ? row.at : found),
    null,
  );
  return { employer: rows.filter((row) => row.stamp === "employer"), since: oldest };
}

/** A bar's width in percent of the biggest value (0 to 100). */
export function barPct(value, max) {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(100, (value / max) * 100);
}

/** A column's height in whole pixels, the biggest value being `full` tall (180 by default). */
export function barHeight(value, maxEarned, full = 180) {
  return Math.round((barPct(value, maxEarned) / 100) * full);
}
