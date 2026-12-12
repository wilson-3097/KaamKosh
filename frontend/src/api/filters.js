// The jobs filters, as the API takes them (api_completion.md section 32): one filter object in,
// one query string out. The live adapter sends it, the mock reads it, data/jobFilters.js builds it
// from the page's URL. Nothing here knows about screens.

/** Every value a filter may take. A value outside these is a 400 on the real API. */
export const TABS = [
  "all",
  "awaiting_ok",
  "open",
  "finished",
  "new",
  "in_progress",
  "waiting_parts",
  "late",
  "completed_today",
  "pending",
  "this_week",
];
export const STATUSES = ["new", "in_progress", "waiting_parts", "completed"];
export const PAYMENTS = ["unpaid", "partial", "paid", "due"];
export const PERIODS = ["today", "yesterday", "week", "month"];
export const SORTS = [
  "newest",
  "oldest",
  "amount_high",
  "amount_low",
  "due_high",
  "profit_high",
  "profit_low",
];
/** The amount sorts answer one group with an empty label: a flat list. */
export const AMOUNT_SORTS = ["amount_high", "amount_low", "due_high", "profit_high", "profit_low"];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const WHOLE = /^\d{1,9}$/;
const MAX_Q = 100;

/**
 * @typedef {object} JobFilters Every key optional; absent means "no filter".
 * @property {string} [tab] one of TABS ("all" is the same as none)
 * @property {string} [q] a name, vehicle, plate digits or job number
 * @property {string[]} [status] one or more of STATUSES
 * @property {"unpaid"|"partial"|"paid"|"due"} [payment]
 * @property {string} [assignee] a name or "none"
 * @property {number} [customer_id]
 * @property {"today"|"yesterday"|"week"|"month"} [period]
 * @property {string} [from] "YYYY-MM-DD", with `to`
 * @property {string} [to] "YYYY-MM-DD"
 * @property {number} [min_amount] rupees
 * @property {number} [max_amount] rupees
 * @property {boolean} [repeat] true: repeat customers only; false: first-time only
 * @property {"none"} [bill] "none": jobs with no bill said yet (total 0)
 * @property {boolean} [confirmed] true: confirmed; false: waiting for the manager's OK
 * @property {"newest"|"oldest"|"amount_high"|"amount_low"|"due_high"|"profit_high"|"profit_low"} [sort]
 */

const blank = (value) => value === undefined || value === null || value === "";

/**
 * A filter object cleaned the way the API reads it: only known keys, only values that are
 * valid (a bad one is dropped, not sent), `tab: "all"` and `sort: "newest"` left out.
 * Pure; the input is not changed.
 * @param {Record<string, unknown>} [input]
 * @returns {JobFilters}
 */
export function cleanFilters(input = {}) {
  const out = {};
  const f = input ?? {};
  if (typeof f.tab === "string" && TABS.includes(f.tab) && f.tab !== "all") out.tab = f.tab;
  if (typeof f.q === "string" && f.q.trim()) out.q = f.q.trim().slice(0, MAX_Q);
  const status = (Array.isArray(f.status) ? f.status : String(f.status ?? "").split(","))
    .map((s) => String(s).trim())
    .filter((s) => STATUSES.includes(s));
  if (status.length > 0) out.status = STATUSES.filter((s) => status.includes(s));
  if (PAYMENTS.includes(f.payment)) out.payment = f.payment;
  if (typeof f.assignee === "string" && f.assignee.trim()) out.assignee = f.assignee.trim();
  const customer = Number(f.customer_id);
  if (!blank(f.customer_id) && Number.isInteger(customer) && customer > 0) {
    out.customer_id = customer;
  }
  if (PERIODS.includes(f.period)) {
    out.period = f.period;
  } else if (typeof f.from === "string" && DAY.test(f.from) && DAY.test(String(f.to))) {
    // A range needs both ends, the earlier one first.
    const [from, to] = f.from <= f.to ? [f.from, f.to] : [f.to, f.from];
    out.from = from;
    out.to = to;
  }
  for (const key of ["min_amount", "max_amount"]) {
    if (!blank(f[key]) && WHOLE.test(String(f[key]))) out[key] = Number(f[key]);
  }
  if (f.bill === "none") out.bill = "none";
  if (f.repeat === true || f.repeat === "1" || f.repeat === 1) out.repeat = true;
  else if (f.repeat === false || f.repeat === "0" || f.repeat === 0) out.repeat = false;
  if (f.confirmed === true || f.confirmed === "1" || f.confirmed === 1) out.confirmed = true;
  else if (f.confirmed === false || f.confirmed === "0" || f.confirmed === 0) out.confirmed = false;
  if (SORTS.includes(f.sort) && f.sort !== "newest") out.sort = f.sort;
  return out;
}

/**
 * The query string of a filter object (no leading "?"), the API's own names:
 * `status=new,in_progress&payment=due&repeat=1&sort=due_high`. Empty when nothing is set.
 * @param {Record<string, unknown>} [filters]
 */
export function filterQuery(filters = {}) {
  const f = cleanFilters(filters);
  const params = new URLSearchParams();
  for (const key of [
    "tab",
    "q",
    "status",
    "payment",
    "assignee",
    "customer_id",
    "period",
    "from",
    "to",
    "min_amount",
    "max_amount",
    "repeat",
    "bill",
    "confirmed",
    "sort",
  ]) {
    const value = f[key];
    if (value === undefined) continue;
    if (key === "status") params.set(key, value.join(","));
    else if (key === "repeat" || key === "confirmed") params.set(key, value ? "1" : "0");
    else params.set(key, String(value));
  }
  // URLSearchParams writes a space as "+" and a comma as %2C; both are read back by the API.
  return params.toString().replace(/%2C/g, ",");
}

/** A stable string for a filter object: the same filters give the same key whatever the order. */
export function filterKey(filters = {}) {
  return filterQuery(filters);
}
