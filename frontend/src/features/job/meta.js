// The small grey lines of a job: who has it and when it is due, who wrote an update and when.

import { dayDiff, dayLabel, dueLabel, timeLabel } from "@/lib/format.js";

const join = (parts) => parts.filter(Boolean).join(" · ");

/** "राजू · कल" / "Raju · Tomorrow". A late job shows who only: the Late mark stands for the day. */
export function whoWhen(pick, lang, job) {
  const due = job.due && !job.overdue ? dueLabel(lang, job.due) : "";
  return join([pick.field(job, "assignee"), due]);
}

/** "शर्मा जी · स्विफ्ट" / "Sharma ji · Swift". */
export function customerVehicle(pick, job) {
  return join([pick.field(job, "customer"), pick.field(job, "vehicle")]);
}

/** The clock of a moment today ("11:40"); on another day the day comes first ("कल · 11:40"). */
export function whenLabel(lang, at) {
  if (!at) return "";
  if (dayDiff(at) === 0) return timeLabel(at);
  return join([dayLabel(lang, at), timeLabel(at)]);
}

/** "राजू · 11:40": who did something and when. `field` names the person ("author", "decided_by"). */
export function stamp(pick, lang, record, field, at) {
  return join([pick.field(record, field), whenLabel(lang, at)]);
}

/** The mark that goes with an update's amount, or null: estimate, done, paid or pending. */
export function amountMark(item) {
  if (item.amount_kind === "estimate") return "estimate";
  if (item.status === "completed") return "completed";
  if (item.payment === "received") return "paid";
  if (item.payment === "pending") return "pending";
  return null;
}

/**
 * A parts cost: what the worker paid for parts, saved as its own row beside the update that
 * holds the sentence. It is not a charge to the customer and is never part of a total.
 */
export function isPartsCost(item) {
  return item?.amount_kind === "cost";
}
