// What the Bill card and the stat strip of the web job page draw, read from a JobDetail. Nothing is
// invented: a discount is there only when the API's items add up to more than the total.

import { breakdownModel } from "@/lib/breakdown.js";

const MAX_PRICE = 999999999;

const num = (value) => Number(value) || 0;

/**
 * billModel(detail): { items, discount, subtotal, total, advance, received, due, state, hasTotal }.
 * `cost` is what the work cost the worker, `profit` the bill less it (null until both are known), `costItems` each
 * thing's cost. `advance` is what came before the work was done; `received` is the rest of what was paid.
 */
export function billModel(detail) {
  const job = detail?.job ?? {};
  const items = detail?.items ?? [];
  const total = num(job.total);
  const paid = num(job.paid);
  const advance = Math.min(num(job.advance), paid);
  const due = job.due_amount ?? Math.max(0, total - paid);
  const discount = num(job.discount) > 0 ? num(job.discount) : null;
  return {
    items,
    discount,
    subtotal: discount !== null ? num(detail?.items_total) : null,
    total,
    advance,
    received: Math.max(0, paid - advance),
    due: num(due),
    cost: num(job.cost),
    profit: job.profit ?? null,
    costItems: detail?.cost_items ?? [],
    breakdown: breakdownModel(detail),
    state: job.payment_state ?? { received: "paid", partial: "partial" }[job.payment] ?? "unpaid",
    hasTotal: total > 0,
  };
}

/** The price a person typed as whole rupees (1 to 999,999,999), or null when it is not one. */
export function parsePrice(text) {
  const digits = String(text ?? "").trim();
  if (!/^\d{1,9}$/.test(digits)) return null;
  const value = Number(digits);
  return value >= 1 && value <= MAX_PRICE ? value : null;
}

/**
 * The job's new total when one item's price changes: the API edits the amount of the job's newest
 * update (there is no call for one item), so the page sends the total the new price makes. Null
 * when that total is not a price the API takes.
 */
export function totalAfterEdit(model, item, price) {
  const next = model.total - num(item.amount) + price;
  return next >= 1 && next <= MAX_PRICE ? next : null;
}
