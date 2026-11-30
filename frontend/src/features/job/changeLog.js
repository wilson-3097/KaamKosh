// The job's change log as a person reads it. The log carries column names, ids and timestamps: this gives each column
// the word the job page uses for it, shows a value as money, a date or a status word, and leaves out what has no
// reading (a column with no word, the id of a person, the time a row was removed).
import { money, monthDay } from "@/lib/format.js";

// The log's column names and the words that name them (the same as the reply card's and the job page's).
const LABEL = {
  amount: "reply.fact.amount",
  payment: "reply.fact.payment",
  status: "reply.fact.status",
  customer: "reply.fact.customer",
  vehicle: "reply.fact.vehicle",
  complaint: "reply.fact.complaint",
  diagnosis: "reply.fact.finding",
  work_done: "reply.fact.work",
  needs: "reply.fact.need",
  due_date: "reply.fact.due",
  assigned_to: "reply.fact.with",
  parts_cost: "w.job.partsCost",
  deleted_at: "reply.title.removed",
};
const MONEY = new Set(["amount", "parts_cost"]);
// Their values are ids or timestamps; the row says what happened, not the raw value.
const NO_VALUE = new Set(["assigned_to", "deleted_at"]);

/** The rows of the log a person can read: a column with no word of its own is left out. */
export const changeRows = (log) => (log ?? []).filter((row) => row.field in LABEL);

/** What a row changed. A removed update reads Removed, or Restored when an undo brought it back. */
export function changeLabel(t, row) {
  if (row.field === "deleted_at")
    return t(row.after ? "reply.title.removed" : "reply.title.restored");
  return t(LABEL[row.field]);
}

/** A value of the log as it reads, or null where there is none to show. */
export function changeValue(t, lang, field, value) {
  if (value === null || value === undefined || value === "" || NO_VALUE.has(field)) return null;
  if (MONEY.has(field)) {
    const n = Number(value);
    return Number.isFinite(n) ? money(n) : String(value);
  }
  if (field === "status") return wordOr(t, `status.${value}`, value);
  if (field === "payment") return wordOr(t, `pay.${value}`, value);
  if (field === "due_date") return monthDay(lang, value, { short: true });
  return String(value);
}

function wordOr(t, key, value) {
  return t(key) === key ? String(value) : t(key);
}
