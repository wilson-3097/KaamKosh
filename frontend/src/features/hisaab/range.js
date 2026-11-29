// The days an Insights page covers: the last six months (default), or any days asked for.
// The address holds it: none = last six months, ?from=YYYY-MM-DD&to=YYYY-MM-DD.
import { istDay } from "@/lib/format.js";
import { shiftMonth } from "./web/hisaabParts.jsx";

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** @param {URLSearchParams} params @param {string} [today] "YYYY-MM-DD", India day
 * @returns {{ kind: "6m" | "custom", from: string, to: string }} */
export function spanOf(params, today = istDay()) {
  const current = today.slice(0, 7);
  const from = params.get("from");
  const to = params.get("to");
  if (from && to && DAY.test(from) && DAY.test(to) && from <= to && to <= today) {
    // the server answers at most 24 months
    const oldest = `${shiftMonth(to.slice(0, 7), -23)}-01`;
    return { kind: "custom", from: from < oldest ? oldest : from, to };
  }
  return { kind: "6m", from: `${shiftMonth(current, -5)}-01`, to: today };
}

/** The address params for a choice: "6m" or "custom" (with the days now shown). */
export function paramsFor(choice, span) {
  return choice === "custom" ? { from: span.from, to: span.to } : {};
}
