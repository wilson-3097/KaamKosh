// The days an Insights page covers: the last six months (default), one month, or any days asked for.
// The address holds it: none = last six months, ?month=YYYY-MM, or ?from=YYYY-MM-DD&to=YYYY-MM-DD.
import { istDay } from "@/lib/format.js";
import { lastDayOf, shiftMonth } from "./web/hisaabParts.jsx";

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** @param {URLSearchParams} params @param {string} [today] "YYYY-MM-DD", India day
 * @returns {{ kind: "6m" | "month" | "custom", from: string, to: string, month?: string }} */
export function spanOf(params, today = istDay()) {
  const current = today.slice(0, 7);
  const from = params.get("from");
  const to = params.get("to");
  if (from && to && DAY.test(from) && DAY.test(to) && from <= to && to <= today) {
    // the server answers at most 24 months
    const oldest = `${shiftMonth(to.slice(0, 7), -23)}-01`;
    return { kind: "custom", from: from < oldest ? oldest : from, to };
  }
  const month = params.get("month");
  if (month && MONTH.test(month) && month <= current && month >= shiftMonth(current, -59)) {
    const last = lastDayOf(month);
    return { kind: "month", month, from: `${month}-01`, to: [last, today].sort()[0] };
  }
  return { kind: "6m", from: `${shiftMonth(current, -5)}-01`, to: today };
}

/** The address params for a choice: "6m", "YYYY-MM" or "custom" (with the days now shown). */
export function paramsFor(choice, span) {
  if (choice === "6m") return {};
  if (choice === "custom") return { from: span.from, to: span.to };
  return { month: choice };
}
