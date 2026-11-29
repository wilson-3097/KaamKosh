// Shared by the web and mobile job pages.
const num = (value) => Number(value) || 0;

/**
 * breakdownModel(detail): the table of tasks with what each was charged and what it cost. `show` is true when a cost
 * is said by task name (the API has no breakdown for a technician, nor for a job with one lone cost). `charged` is
 * the sum of the prices, null when no task has one; `hasCharged` says whether the Charged column is drawn.
 */
export function breakdownModel(detail) {
  const rows = (detail?.breakdown ?? []).map((row) => ({
    task: row.task,
    charged: row.charged ?? null,
    cost: row.cost ?? null,
  }));
  const hasCharged = rows.some((row) => row.charged !== null);
  const sum = (key) => rows.reduce((n, row) => n + num(row[key]), 0);
  return {
    show: rows.some((row) => row.cost !== null),
    rows,
    hasCharged,
    charged: hasCharged ? sum("charged") : null,
    cost: sum("cost"),
  };
}

/**
 * billTable(detail, workText): the table a web job screen ALWAYS draws, however little is known. Rows are the API's
 * breakdown; without them the job's items as said; without those one row from the work text with the job total.
 * `cost` is the sum of the rows' costs, else the parts cost, else null (no cost said). `profit` is the server's,
 * else the charged amount less the cost (so with no cost said the profit is the whole charge, null with nothing said).
 */
export function billTable(detail, workText = "") {
  const job = detail?.job ?? {};
  const total = num(job.total);
  const parts = num(job.cost) > 0 ? num(job.cost) : null;
  const said = breakdownModel(detail).rows;
  const items = detail?.items ?? [];
  let rows = said;
  if (rows.length === 0 && items.length > 0)
    rows = items.map((item) => ({ task: item.description, charged: item.amount, cost: null }));
  if (rows.length === 0)
    rows = [{ task: workText || "–", charged: total > 0 ? total : null, cost: null }];
  const rowCost = rows.some((row) => row.cost !== null)
    ? rows.reduce((n, row) => n + num(row.cost), 0)
    : null;
  const cost = rowCost ?? parts;
  // A lone row carries the parts cost so Total and row agree.
  if (rows.length === 1 && rows[0].cost === null && cost !== null) rows = [{ ...rows[0], cost }];
  const priced = rows.some((row) => row.charged !== null);
  const charged =
    total > 0 ? total : priced ? rows.reduce((n, row) => n + num(row.charged), 0) : null;
  const profit =
    job.profit ?? (charged === null && cost === null ? null : num(charged) - num(cost));
  return { rows, charged, cost, profit };
}
