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
