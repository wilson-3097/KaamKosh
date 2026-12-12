// What the customer page draws out of `api.customer(id)`, shared by the phone and the web page.
// Nothing here is composed text: words come from strings, lines from the server.

import { isOwed, owedOf as jobOwedOf } from "@/data/derive.js";
import { pickLine } from "@/i18n/index.jsx";
import { clock24, dayDiff, dayLabel, weekdayDate } from "@/lib/format.js";

/**
 * The jobs still ahead: not completed, with a due day of today or later. Soonest first, then the
 * visit time. The API's own order (newest first) is kept for the rest of the list.
 */
export function comingUp(jobs, now = new Date()) {
  return (jobs ?? [])
    .filter((job) => job.status !== "completed" && job.due && dayDiff(job.due, now) >= 0)
    .sort(
      (a, b) =>
        String(a.due).localeCompare(String(b.due)) ||
        String(a.visit_time ?? "99:99").localeCompare(String(b.visit_time ?? "99:99")),
    );
}

/** "Tomorrow, Sun Nov 29": the server's due word while it is a word (today, tomorrow), else the date. */
export function comingUpDay(lang, job, now = new Date()) {
  const date = weekdayDate(lang, job.due);
  const word = dayDiff(job.due, now) <= 1 ? pickLine(lang, job.labels?.due) : "";
  return word ? `${word}, ${date}` : date;
}

/** The digits of a stored phone, for comparing it with a log row. */
const digitsOf = (value) => String(value ?? "").replace(/\D/g, "");

/**
 * The newest change of the customer's place or phone, from the change log of their newest job:
 * `{ kind: "place" | "phone", from, to, at }` or null. The API logs both under the field
 * "customer"; a row counts only while its new value is what the customer has now (an undone edit
 * leaves a row with no new value, and a rename never matches).
 */
export function lastContactChange(customer, log) {
  if (!customer) return null;
  for (const row of log ?? []) {
    if (row.field !== "customer" || !row.after) continue;
    if (customer.place && row.after === customer.place) {
      return { kind: "place", from: row.before ?? null, to: row.after, at: row.at };
    }
    if (customer.phone && digitsOf(row.after) === digitsOf(customer.phone)) {
      return { kind: "phone", from: row.before ?? null, to: row.after, at: row.at };
    }
  }
  return null;
}

/** "today 09:10" ("आज 09:10"), or "Nov 20 09:10". */
export function changedWhen(lang, at) {
  return `${dayLabel(lang, at)} ${clock24(at)}`;
}

/** The key and values of the "changed by voice" note. */
export function changedNote(lang, change) {
  const when = changedWhen(lang, change.at);
  const base = `gap.customer.changed.${change.kind}`;
  return change.from
    ? { key: base, vars: { from: change.from, to: change.to, when } }
    : { key: `${base}New`, vars: { to: change.to, when } };
}

/**
 * The job the Remind button is about: the newest one with money still owed, else the newest job.
 * The jobs come newest first.
 */
export function remindJob(jobs) {
  const list = jobs ?? [];
  return (
    list.find((job) => job.payment !== "received" && (job.due_amount ?? 0) > 0) ?? list[0] ?? null
  );
}

/** What the jobs owe: the one rule of derive.owedOf, over the jobs that are owed. */
export function owedOf(jobs) {
  return (jobs ?? []).filter(isOwed).reduce((sum, job) => sum + jobOwedOf(job), 0);
}

/**
 * The best and worst job by profit, from the jobs that have a cost. Needs two such jobs to compare;
 * `worst` is set only when it is a loss.
 */
export function bestWorst(jobs) {
  const costed = (jobs ?? []).filter((job) => job.cost > 0 && typeof job.profit === "number");
  if (costed.length < 2) return { best: null, worst: null };
  const best = costed.reduce((a, b) => (b.profit > a.profit ? b : a));
  const worst = costed.reduce((a, b) => (b.profit < a.profit ? b : a));
  return { best, worst: worst.profit < 0 ? worst : null };
}

const WARN = { bg: "var(--warning-soft)", fg: "var(--warning-text)" };
const GOOD = { bg: "var(--ok-soft)", fg: "var(--ok)" };
const BAD = { bg: "var(--danger-soft)", fg: "var(--danger-text)" };

/**
 * The state word of a job's money: `{ key, tone }` (string keys, a colour pair), or null with no bill.
 * Paid is green, owed amber, owed and late red. The colour always comes with the word.
 */
export function payState(job) {
  if (!(job.total > 0)) return null;
  if (job.payment === "received" || !(job.due_amount > 0)) {
    return { key: "pay.received", tone: GOOD };
  }
  if (job.overdue) return { key: "status.late", tone: BAD };
  const part = job.payment === "partial";
  return {
    key: part ? "pay.partial" : "pay.pending",
    tone: WARN,
  };
}
