// The jobs filters, in one place: the page's URL <-> a filter object, the chips under the search
// box, the count on the Filter button, the rows a role may use, and the export's parameters.
// The phone and the web job lists both read this and nothing else about filters.
//
// The URL uses the API's own names (`?status=new,in_progress&payment=due&sort=due_high&q=sharma`),
// so a link can be shared and the back button walks through the filters.

import { cleanFilters, filterQuery } from "@/api/filters.js";
import { money } from "@/lib/format.js";

/** The URL parameters that are filters. Any other parameter of the page is left alone. */
export const FILTER_PARAMS = [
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
];

/** The rows of the Filter sheet, in the order the design draws them. */
export const ROWS = [
  "status",
  "payment",
  "assignee",
  "customer",
  "when",
  "amount",
  "repeat",
  "confirmed",
  "sort",
];

/**
 * The rows a person may use.
 * - A technician: Status and When (money and customer records are the manager's; their list is
 *   already only the jobs they are involved in, so there is no "Mine only").
 * - A solo worker: no Assigned to, no Waiting for my OK (they have nobody to give a job to and
 *   nobody to confirm).
 * - A manager: every row.
 * @param {{ role?: string }} who `me.user.role`: "manager" | "technician" | "solo"
 * @returns {string[]}
 */
export function rowsFor(who) {
  const role = who?.role;
  if (role === "technician") return ["status", "when"];
  if (role === "solo") {
    return ["payment", "customer", "when", "amount", "repeat", "sort"];
  }
  return [
    "status",
    "payment",
    "assignee",
    "customer",
    "when",
    "amount",
    "repeat",
    "confirmed",
    "sort",
  ];
}

// The filter keys each row writes.
const KEYS_OF_ROW = {
  status: ["status"],
  payment: ["payment"],
  assignee: ["assignee"],
  customer: ["customer_id"],
  when: ["period", "from", "to"],
  amount: ["min_amount", "max_amount"],
  repeat: ["repeat"],
  confirmed: ["confirmed"],
  sort: ["sort"],
};

/**
 * The filters of a page's URL. `tab` and `q` come along (they are the tabs and the search box,
 * not rows of the sheet). A value the API would refuse is dropped.
 * @param {URLSearchParams | string} params
 * @returns {import("@/api/filters.js").JobFilters}
 */
export function filtersFromParams(params) {
  const search = params instanceof URLSearchParams ? params : new URLSearchParams(params ?? "");
  const raw = {};
  for (const key of FILTER_PARAMS) {
    const value = search.get(key);
    if (value !== null) raw[key] = value;
  }
  return cleanFilters(raw);
}

/**
 * The URL parameters for a filter object: every filter written, every other parameter of `base`
 * kept. Give it to `setSearchParams`.
 * @param {import("@/api/filters.js").JobFilters} filters
 * @param {URLSearchParams | string} [base]
 * @returns {URLSearchParams}
 */
export function paramsFromFilters(filters, base) {
  const out = new URLSearchParams(base instanceof URLSearchParams ? base.toString() : (base ?? ""));
  for (const key of FILTER_PARAMS) out.delete(key);
  const written = new URLSearchParams(filterQuery(filters));
  for (const [key, value] of written) out.set(key, value);
  return out;
}

/**
 * One row's filters changed. `patch` keys with `undefined` or `null` are cleared; a `period`
 * clears a date range and a date range clears the period. Returns a new object.
 * @param {import("@/api/filters.js").JobFilters} filters
 * @param {Record<string, unknown>} patch
 */
export function withFilter(filters, patch) {
  const next = { ...filters };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === null) delete next[key];
    else next[key] = value;
  }
  if (patch.period !== undefined && patch.period !== null) {
    next.from = undefined;
    next.to = undefined;
  } else if (patch.from !== undefined && patch.from !== null) {
    next.period = undefined;
  }
  return cleanFilters(next);
}

/** Every row cleared ("Clear"); the tab and the search words stay, they are not on the sheet. */
export function clearFilters(filters) {
  return cleanFilters({ tab: filters?.tab, q: filters?.q });
}

/**
 * Only what the role may use: a technician's payment, amount, customer and others' assignee
 * filters are dropped (the server would answer them, but the sheet does not offer them).
 * @param {import("@/api/filters.js").JobFilters} filters
 * @param {{ role?: string }} who
 */
export function allowedFor(filters, who) {
  const rows = rowsFor(who);
  const out = cleanFilters(filters);
  // `bill=none` has no row in the sheet (it comes from a Home link) but shows as a chip.
  const keep = new Set(who?.role === "technician" ? ["tab", "q"] : ["tab", "q", "bill"]);
  for (const row of rows) for (const key of KEYS_OF_ROW[row]) keep.add(key);
  for (const key of Object.keys(out)) if (!keep.has(key)) delete out[key];
  if (who?.role === "technician") {
    delete out.assignee;
    // a technician's tabs are Open, Finished and All (no tab)
    if (out.tab !== "open" && out.tab !== "finished") delete out.tab;
  }
  return out;
}

/**
 * One chip per active row.
 * - `id`: the row ("status", "payment", "assignee", "customer", "when", "amount", "repeat",
 *   "confirmed", "sort").
 * - `labelKey`: the strings key of the row's name ("filter.payment" = "Payment").
 * - `valueKeys`: strings keys of the value words ("filter.payment.due" = "still owed"), to join
 *   with ", " (status can hold several). Empty when the value is not a word of the app.
 * - `text`: a value that is the same in every language (a name, an amount), or null.
 * - `args`: the raw values: `{ customer_id }`, `{ from, to }`, `{ min, max }`.
 * - `remove`: the filter object with this chip gone: `setSearchParams(paramsFromFilters(chip.remove, params))`.
 *
 * Sort is a chip too ("Sort: most owed") and counts as an active filter, as the design draws it.
 * @param {import("@/api/filters.js").JobFilters} filters
 */
export function activeChips(filters) {
  const f = cleanFilters(filters);
  const chips = [];
  const chip = (id, extra, drop) =>
    chips.push({
      id,
      labelKey: `filter.${id}`,
      valueKeys: [],
      text: null,
      args: {},
      ...extra,
      remove: withFilter(f, Object.fromEntries(drop.map((key) => [key, null]))),
    });

  if (f.status) {
    chip("status", { valueKeys: f.status.map((s) => `filter.status.${s}`) }, ["status"]);
  }
  if (f.payment) {
    chip("payment", { valueKeys: [`filter.payment.${f.payment}`] }, ["payment"]);
  }
  if (f.assignee) {
    chip(
      "assignee",
      f.assignee === "none" ? { valueKeys: ["filter.assignee.none"] } : { text: f.assignee },
      ["assignee"],
    );
  }
  if (f.customer_id !== undefined) {
    chip("customer", { args: { customer_id: f.customer_id } }, ["customer_id"]);
  }
  if (f.period) chip("when", { valueKeys: [`filter.period.${f.period}`] }, ["period"]);
  else if (f.from) chip("when", { args: { from: f.from, to: f.to } }, ["from", "to"]);
  if (f.min_amount !== undefined || f.max_amount !== undefined) {
    const min = f.min_amount;
    const max = f.max_amount;
    const text =
      min !== undefined && max !== undefined
        ? `${money(min)} – ${money(max)}`
        : min !== undefined
          ? `${money(min)}+`
          : `≤ ${money(max)}`;
    chip("amount", { text, args: { min: min ?? null, max: max ?? null } }, [
      "min_amount",
      "max_amount",
    ]);
  }
  if (f.repeat !== undefined) {
    chip("repeat", { valueKeys: [`filter.repeat.${f.repeat ? "yes" : "no"}`] }, ["repeat"]);
  }
  if (f.bill) chip("bill", { valueKeys: ["filter.bill.none"] }, ["bill"]);
  if (f.confirmed !== undefined) {
    chip("confirmed", { valueKeys: [`filter.confirmed.${f.confirmed ? "yes" : "no"}`] }, [
      "confirmed",
    ]);
  }
  if (f.sort) chip("sort", { valueKeys: [`filter.sort.${f.sort}`] }, ["sort"]);
  return chips;
}

/** The number on the Filter button: the active rows (tab and search words do not count). */
export function countActive(filters) {
  return activeChips(filters).length;
}

/** Whether anything narrows the list (a row, a tab other than All, or search words). */
export function isNarrowed(filters) {
  const f = cleanFilters(filters);
  return countActive(f) > 0 || Boolean(f.tab) || Boolean(f.q);
}

/**
 * What the export sends: the same filters as the list, so "Export these 12 jobs" gives those 12.
 * Pass it to `api.exportJobs`, or use `query` to show the link.
 * @param {import("@/api/filters.js").JobFilters} filters
 * @returns {{ filters: import("@/api/filters.js").JobFilters, query: string }}
 */
export function exportParams(filters) {
  const clean = cleanFilters(filters);
  return { filters: clean, query: filterQuery(clean) };
}
