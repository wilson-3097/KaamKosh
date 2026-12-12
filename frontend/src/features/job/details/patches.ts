// The page ahead of the answer: pure edits of a JobDetail that show what the server is about to confirm.
// Each returns a new detail; the real one replaces it when the page reads the job again.
import type { Detail } from "./types.ts";

const withJob = (d: Detail, patch: Record<string, unknown>): Detail => ({
  ...d,
  job: { ...d.job, ...patch },
});

/** The profit follows the bill and the cost (null while no cost is known, as the server says). */
function money(d: Detail, total: number, cost: number): Detail {
  const paid = Math.min(Number(d.job.paid) || 0, total);
  return withJob(d, {
    total,
    cost,
    profit: cost > 0 ? total - cost : null,
    paid,
    due_amount: Math.max(0, total - paid),
  });
}

export const applyAmount = (d: Detail, total: number): Detail => {
  const r = money(d, total, Number(d.job.cost) || 0);
  return r.job.paid > 0 && r.job.paid >= total ? withJob(r, { payment: "received" }) : r;
};

/** The whole money received so far: 0 pending, the total paid, between part paid. */
export function applyReceived(d: Detail, received: number): Detail {
  const total = Number(d.job.total) || 0;
  const payment =
    received >= total && total > 0 ? "received" : received > 0 ? "partial" : "pending";
  return withJob(d, { paid: received, due_amount: Math.max(0, total - received), payment });
}

/** finding / work_done: the newest live update of that field is rewritten, or a note is added with it. */
export function applyText(d: Detail, field: "diagnosis" | "work_done", text: string): Detail {
  const list: Detail[] = d.timeline ?? [];
  const live = list.filter((u) => !u.deleted_at && u[field] != null);
  const newest = [...live].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id)[0];
  if (newest) {
    return {
      ...d,
      timeline: list.map((u) => (u === newest ? { ...u, [field]: text, [`${field}_t`]: null } : u)),
    };
  }
  const note = {
    id: -Date.now(),
    kind: "update",
    at: new Date().toISOString(),
    amount_kind: null,
    amount: null,
    deleted_at: null,
    decision: null,
    text: null,
    transcript: "",
    source: "typed",
    status: null,
    payment: null,
    diagnosis: null,
    work_done: null,
    [field]: text,
  };
  return { ...d, timeline: [note, ...list] };
}

type Part = { id: number; description: string; amount: number };

function withParts(d: Detail, parts: Part[]): Detail {
  const cost = parts.reduce((n, p) => n + p.amount, 0);
  // `cost` may also hold a total said as one figure (the "Parts bought" row): keep what the rows do not cover.
  const rows: Part[] = d.cost_items ?? [];
  const rest = Math.max(0, (Number(d.job.cost) || 0) - rows.reduce((n, p) => n + p.amount, 0));
  return { ...money(d, Number(d.job.total) || 0, cost + rest), cost_items: parts };
}

export const applyAddPart = (d: Detail, description: string, amount: number): Detail =>
  withParts(d, [...(d.cost_items ?? []), { id: -Date.now(), description, amount }]);

export const applyEditPart = (d: Detail, id: number, description: string, amount: number): Detail =>
  withParts(
    d,
    (d.cost_items as Part[]).map((p) => (p.id === id ? { ...p, description, amount } : p)),
  );

export const applyRemovePart = (d: Detail, id: number): Detail =>
  withParts(
    d,
    (d.cost_items as Part[]).filter((p) => p.id !== id),
  );
