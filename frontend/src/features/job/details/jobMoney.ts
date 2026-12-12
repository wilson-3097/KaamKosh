// The money of one job as the details page draws it: the payment stamp, the four tiles and the received bar.
// Pure: it reads the JobDetail's `job` and decides nothing the server did not already say.

export interface MoneyJob {
  total?: number | null;
  paid?: number | null;
  due_amount?: number | null;
  cost?: number | null;
  profit?: number | null;
  payment?: "received" | "pending" | "partial" | null;
}

export type PayState = "paid" | "part" | "pending";
export type StampKind = PayState | "loss";

export interface JobMoney {
  total: number;
  /** Rupees received so far (the whole total once the job is Paid). */
  paid: number;
  left: number;
  cost: number;
  /** total - cost, or null (Open) while there is no bill or no cost known. */
  profit: number | null;
  /** A bill exists: before it the page has no money to show. */
  billed: boolean;
  payState: PayState;
  /** The stamp: null before a bill; "loss" only when everything is paid and the cost was above the bill. */
  stamp: StampKind | null;
}

const num = (n: unknown): number => Number(n) || 0;

export function jobMoney(job: MoneyJob): JobMoney {
  const total = num(job.total);
  const cost = num(job.cost);
  const received = job.payment === "received" && total > 0;
  const paid = received ? total : Math.min(num(job.paid), total);
  const left = received
    ? 0
    : Math.max(0, job.due_amount == null ? total - paid : num(job.due_amount));
  const billed = total > 0;
  const profit = billed && job.profit != null ? num(job.profit) : null;
  const payState: PayState = left <= 0 && billed ? "paid" : paid > 0 ? "part" : "pending";
  const stamp: StampKind | null = !billed
    ? null
    : payState === "paid" && profit !== null && profit < 0
      ? "loss"
      : payState;
  return { total, paid, left, cost, profit, billed, payState, stamp };
}

export interface Tile {
  key: "billed" | "left" | "parts" | "profit";
  /** The count-up target (whole rupees, positive); null for "Nil" (tone oweOk) and "Open" (tone open). */
  value: number | null;
  /** Mini bar, 0 to 100. */
  bar: number;
  tone: "bill" | "owe" | "oweOk" | "parts" | "profit" | "loss" | "open";
  negative?: boolean;
}

const pct = (part: number, whole: number): number =>
  whole > 0 ? Math.max(0, Math.min(100, (part / whole) * 100)) : 0;

/** The four tiles: Billed, Left to pay, Parts cost, Profit (Loss when the cost is above the bill). */
export function tilesOf(m: JobMoney): Tile[] {
  const loss = m.profit !== null && m.profit < 0;
  return [
    { key: "billed", value: m.total, bar: m.billed ? 100 : 0, tone: "bill" },
    m.left > 0
      ? { key: "left", value: m.left, bar: pct(m.paid, m.total), tone: "owe" }
      : { key: "left", value: null, bar: m.billed ? 100 : 0, tone: "oweOk" },
    {
      key: "parts",
      value: m.cost,

      bar: m.billed ? pct(m.cost, m.total) : m.cost > 0 ? 100 : 0,
      tone: "parts",
    },
    m.profit === null
      ? { key: "profit", value: null, bar: 0, tone: "open" }
      : {
          key: "profit",
          value: Math.abs(m.profit),

          bar: pct(Math.abs(m.profit), m.total),
          tone: loss ? "loss" : "profit",
          negative: loss,
        },
  ];
}
