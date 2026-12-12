// kn, bn, ta: draft, needs native review.
// Every measure of design 6.7, the one place Hisaab and the chat count from (P1 items 10 and 11).
// This is the shop-filtered accessor for these counts: every query starts from `job j WHERE j.shop_id = $1`, leaves
// out removed jobs and removed updates, and binds every value as a parameter. The only text put into SQL comes
// from the fixed fragments below, never from a request or the model. Days are India days, both ends included.

import type { Trade } from "@kaamkosh/shared/trades";
import type { Hisaab, Measure } from "@kaamkosh/shared/types";
import { OTHER_WORK, OTHER_WORK_LABEL, WORK_TYPES } from "@kaamkosh/shared/workTypes";
import type { Db } from "../db.ts";
import { inr, jobsLine, monthLabel, monthShort, rangeLine } from "../display.ts";
import { addDays, istDay, istDayStartUtc, moneyMonthFrom } from "../time.ts";

export type { Measure };
export type Group = "work_type" | "customer" | "technician" | "payment";
/** India days, both ends included. */
export type Days = { from: string; to: string };
/** Ids are this shop's: a foreign id simply matches nothing, because every query is filtered by the shop. */
export type Filter = {
  customer_id?: number;
  work_type?: string;
  technician_id?: number;
  payment?: "received" | "pending";
};
/** key: a work type id, a payment ("received", "pending" or "none"), or a customer's or member's id as text. */
export type Row = {
  key: string;
  label: string;
  jobs: number;
  value: number | null;
  /** pending and spent rows: the earliest instant counted (how long money has been due). */
  since?: string | null;
};

type Base = "earned" | "spent" | "pending";
type Sum = { label: string; jobs: number; value: number; since: string | null };
/** "day" groups by India day (the Ask answer's trend line). */
type By = Group | "day";

const KEY: Record<Group | "none", string> = {
  none: "'all'",
  work_type: `coalesce(j.work_type, '${OTHER_WORK}')`,
  customer: "j.customer_id::text",
  technician: "j.assigned_to::text",
  payment: "coalesce(j.payment, 'none')",
};
const LABEL: Record<Group | "none", string> = {
  none: "'all'",
  work_type: KEY.work_type,
  customer: "max(c.name)",
  technician: "max(t.name)",
  payment: KEY.payment,
};

/** The UTC instants that bound a span of India days: [start of `from`, start of the day after `to`). */
function bounds(days: Days): [string, string] {
  return [
    istDayStartUtc(days.from).toISOString(),
    istDayStartUtc(addDays(days.to, 1)).toISOString(),
  ];
}

const byValue = (a: Row, b: Row) =>
  (b.value ?? -1) - (a.value ?? -1) || b.jobs - a.jobs || a.label.localeCompare(b.label);

export type Metrics = ReturnType<typeof metrics>;

export function metrics(db: Db, shopId: number) {
  /** earned: totals of jobs completed in the days. spent: parts costs said in the days. pending: totals of jobs
   * with payment pending, completed in the days, or of any date when `days` is null. */
  async function base(
    b: Base,
    days: Days | null,
    by: By | null,
    f: Filter,
  ): Promise<Map<string, Sum>> {
    const params: unknown[] = [shopId];
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    const where = ["j.shop_id = $1", "j.deleted_at IS NULL"];
    let from = "job j";
    let value = "j.total";
    const span = days ? bounds(days) : null;
    if (b === "spent") {
      from +=
        " JOIN job_update u ON u.job_id = j.id AND u.deleted_at IS NULL AND u.amount_kind = 'cost'";
      value = "u.amount";
      if (span) where.push(`u.created_at >= ${p(span[0])}`, `u.created_at < ${p(span[1])}`);
    } else {
      if (b === "earned") where.push("j.completed_at IS NOT NULL");
      // money still due on a finished job or one said to be pending or part paid (owed.ts is the same rule)
      if (b === "pending") {
        where.push(
          "j.total > j.paid",
          "(j.payment IN ('pending', 'partial') OR j.completed_at IS NOT NULL)",
        );
        value = "(j.total - j.paid)";
      }
      if (span) where.push(`j.completed_at >= ${p(span[0])}`, `j.completed_at < ${p(span[1])}`);
    }
    if (f.customer_id !== undefined) where.push(`j.customer_id = ${p(f.customer_id)}`);
    if (f.technician_id !== undefined) where.push(`j.assigned_to = ${p(f.technician_id)}`);
    if (f.payment !== undefined) where.push(`j.payment = ${p(f.payment)}`);
    if (f.work_type !== undefined) where.push(`${KEY.work_type} = ${p(f.work_type)}`);
    const g = by ?? "none";
    // Money owed on a job with no name stays a row ("No name"), so the rows add up to the total pending.
    const noName = b === "pending" && g === "customer";
    if ((g === "customer" || g === "technician") && !noName) where.push(`${KEY[g]} IS NOT NULL`);
    const at = b === "spent" ? "u.created_at" : "coalesce(j.completed_at, j.created_at)";
    const day = `to_char(${at} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`;
    const key = g === "day" ? day : noName ? "coalesce(j.customer_id::text, 'none')" : KEY[g];
    const label = g === "day" ? day : noName ? "coalesce(max(c.name), 'No name')" : LABEL[g];
    const rows = await db.query<{
      key: string;
      label: string;
      jobs: number;
      value: number;
      since: string | null;
    }>(
      `SELECT ${key} AS key, ${label} AS label, count(DISTINCT j.id) AS jobs,
              coalesce(sum(${value}), 0) AS value, min(${at}) AS since
         FROM ${from}
         LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
         LEFT JOIN "user" t ON t.id = j.assigned_to AND t.shop_id = j.shop_id
        WHERE ${where.join(" AND ")}
        GROUP BY 1`,
      params,
    );
    return new Map(
      rows.map((r) => [
        r.key,
        { label: r.label, jobs: Number(r.jobs), value: Number(r.value), since: r.since },
      ]),
    );
  }

  /** One measure, grouped one way or not at all. Rows largest first. */
  async function rows(m: Measure, days: Days | null, by: By | null, f: Filter): Promise<Row[]> {
    const out: Row[] = [];
    if (m === "spent" || m === "pending") {
      for (const [key, s] of await base(m, days, by, f)) out.push({ key, ...s });
    } else {
      const earned = await base("earned", days, by, f);
      const spent = m === "kept" ? await base("spent", days, by, f) : new Map<string, Sum>();
      const keys = new Set([...earned.keys(), ...spent.keys()]);
      for (const key of keys) {
        const e = earned.get(key);
        const s = spent.get(key);
        const jobs = e?.jobs ?? 0;
        const label = e?.label ?? s?.label ?? key;
        const value =
          m === "earned"
            ? (e?.value ?? 0)
            : m === "jobs"
              ? jobs
              : m === "kept"
                ? (e?.value ?? 0) - (s?.value ?? 0)
                : jobs === 0
                  ? null
                  : Math.round((e?.value ?? 0) / jobs);
        out.push({ key, label, jobs, value });
      }
    }
    return out.sort(byValue);
  }

  return {
    /** A measure over the days (null: any date) for the filter. average is null with no jobs. */
    async figure(
      m: Measure,
      days: Days | null,
      f: Filter = {},
    ): Promise<{ value: number | null; jobs: number }> {
      const r = (await rows(m, days, null, f))[0];
      if (r) return { value: r.value, jobs: r.jobs };
      return { value: m === "average" ? null : 0, jobs: 0 };
    },

    /** A measure per work type, customer, technician or payment, largest first. */
    table: (m: Measure, days: Days | null, by: Group, f: Filter = {}) => rows(m, days, by, f),

    /** A measure per India day (key "YYYY-MM-DD"); days with nothing are absent. */
    byDay: (m: Measure, days: Days | null, f: Filter = {}) => rows(m, days, "day", f),

    /** Finished jobs of the days with what each charged and what its parts cost (the Ask profit answer). */
    async jobProfits(
      days: Days,
      f: Filter = {},
    ): Promise<{ id: number; name: string | null; revenue: number; cost: number }[]> {
      const params: unknown[] = [shopId];
      const p = (v: unknown) => {
        params.push(v);
        return `$${params.length}`;
      };
      const [from, to] = bounds(days);
      const where = [
        "j.shop_id = $1",
        "j.deleted_at IS NULL",
        "j.completed_at IS NOT NULL",
        `j.completed_at >= ${p(from)}`,
        `j.completed_at < ${p(to)}`,
      ];
      if (f.customer_id !== undefined) where.push(`j.customer_id = ${p(f.customer_id)}`);
      if (f.technician_id !== undefined) where.push(`j.assigned_to = ${p(f.technician_id)}`);
      if (f.payment !== undefined) where.push(`j.payment = ${p(f.payment)}`);
      if (f.work_type !== undefined) where.push(`${KEY.work_type} = ${p(f.work_type)}`);
      const r = await db.query<{ id: number; name: string | null; revenue: number; cost: number }>(
        `SELECT j.id, c.name, j.total AS revenue,
                coalesce((SELECT sum(u.amount) FROM job_update u WHERE u.job_id = j.id
                           AND u.deleted_at IS NULL AND u.amount_kind = 'cost'), 0) AS cost
           FROM job j LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
          WHERE ${where.join(" AND ")}`,
        params,
      );
      return r.map((x) => ({
        ...x,
        id: Number(x.id),
        revenue: Number(x.revenue),
        cost: Number(x.cost),
      }));
    },

    /** The India day of the shop's first live job, or null for a shop with none. */
    async firstDay(): Promise<string | null> {
      const r = await db.query<{ at: string | null }>(
        "SELECT min(created_at) AS at FROM job WHERE shop_id = $1 AND deleted_at IS NULL",
        [shopId],
      );
      const at = r[0]?.at;
      return at ? istDay(new Date(at)) : null;
    },

    /** This shop's customers or members by id, for refs the chat checks. */
    async names(kind: "customer" | "technician"): Promise<{ id: number; name: string }[]> {
      return db.query<{ id: number; name: string }>(
        kind === "customer"
          ? "SELECT id, name FROM customer WHERE shop_id = $1 ORDER BY id"
          : `SELECT id, name FROM "user" WHERE shop_id = $1 AND role = 'technician' ORDER BY id`,
        [shopId],
      );
    },
  };
}

// ---------------------------------------------------------------- months, India time

/** "YYYY-MM" plus n months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/** A month's days, cut at `today` when it runs past it. */
export function monthDays(month: string, today: string): Days {
  const last = addDays(`${addMonths(month, 1)}-01`, -1);
  return { from: `${month}-01`, to: last < today ? last : today };
}

// ---------------------------------------------------------------- Hisaab

const TOP_TYPES = 4;
const TOP_CUSTOMERS = 10;

/** The six insights of GET /api/hisaab (design 6.7, specs 9), counted at `now`. */
export async function hisaab(
  db: Db,
  shopId: number,
  now: Date,
  asked?: string,
  span?: Days,
): Promise<Hisaab> {
  const m = metrics(db, shopId);
  const today = istDay(now);
  const month = asked ?? today.slice(0, 7);
  // The default running month follows the one money rule (days 1-7: the last 30 days); `range` names the real
  // days. An explicit ?month= is always the calendar month, so the headline equals that month's bar.
  const thisMonth: Days =
    asked === undefined && month === today.slice(0, 7)
      ? { from: moneyMonthFrom(today), to: today }
      : monthDays(month, today);
  // A month still running is set against the same days of the last one ("1-29 Nov" with "1-29 Oct"), not all of it.
  const before = addMonths(month, -1);
  const lastFull = monthDays(before, today);
  const sameDay = `${before}-${thisMonth.to.slice(8)}`;
  // In its first week a running month is set against all of the last one: one day of it is no comparison.
  const lastMonth: Days =
    thisMonth.to < monthDays(month, "9999-12-31").to && Number(thisMonth.to.slice(8)) > 7
      ? { from: lastFull.from, to: lastFull.to < sameDay ? lastFull.to : sameDay }
      : lastFull;
  const sixMonths: Days = { from: `${addMonths(month, -5)}-01`, to: thisMonth.to };
  // The months chart: the days asked for (`?from=&to=`), else the last six months. The totals above it are lifetime.
  const totalSpan = span ?? sixMonths;

  // Two at a time at most, here and below: one Hisaab must not hold the whole pool of five while phones poll.
  const [[earned, spent], [pending, last]] = [
    await Promise.all([m.figure("earned", thisMonth), m.figure("spent", thisMonth)]),
    await Promise.all([m.figure("pending", null), m.figure("earned", lastMonth)]),
  ];
  const first = await m.firstDay();

  // The last six months, oldest first. A month that ended before the shop's first record is left out, never ₹0.
  const months: { month: string; earned: number; spent: number }[] = [];
  for (let k = 5; k >= 0; k--) {
    const mm = addMonths(month, -k);
    const days = monthDays(mm, today);
    if (first === null || days.to < first) continue;
    const [e, s] = await Promise.all([m.figure("earned", days), m.figure("spent", days)]);
    months.push({ month: mm, earned: e.value ?? 0, spent: s.value ?? 0 });
  }

  // This month by work type: the top four, then everything else as "other".
  const types = await m.table("earned", thisMonth, "work_type");
  const top = types.filter((r) => r.key !== OTHER_WORK).slice(0, TOP_TYPES);
  const rest = types.filter((r) => !top.includes(r));
  const work_types: { type: string; jobs: number; value: number }[] = top.map((r) => ({
    type: r.key,
    jobs: r.jobs,
    value: r.value ?? 0,
  }));
  const restJobs = rest.reduce((n, r) => n + r.jobs, 0);
  if (restJobs > 0)
    work_types.push({
      type: OTHER_WORK,
      jobs: restJobs,
      value: rest.reduce((n, r) => n + (r.value ?? 0), 0),
    });

  // Regular customers (solo): most jobs in six months, ties to more money. Technicians (team): this month.
  const kind = (
    await db.query<{ kind: string }>("SELECT kind FROM shop WHERE id = $1", [shopId])
  )[0]?.kind;
  const byJobs = (a: Row, b: Row) => b.jobs - a.jobs || (b.value ?? 0) - (a.value ?? 0);
  // Each person's earnings: what was charged (value), what it cost the shop and what was kept (profit).
  const peopleRows = (rows: Row[], kept: Row[]) =>
    rows.map((r) => {
      const profit = kept.find((k) => k.key === r.key)?.value ?? r.value ?? 0;
      return {
        id: Number(r.key),
        name: r.label,
        jobs: r.jobs,
        value: r.value ?? 0,
        cost: (r.value ?? 0) - profit,
        profit,
      };
    });
  const people: {
    kind: "customers" | "technicians";
    rows: { id: number; name: string; jobs: number; value: number; cost: number; profit: number }[];
  } =
    kind === "team"
      ? {
          kind: "technicians",
          rows: peopleRows(
            (await m.table("earned", thisMonth, "technician")).sort(byJobs),
            await m.table("kept", thisMonth, "technician"),
          ),
        }
      : {
          kind: "customers",
          // each regular customer with what they were charged, what it cost and what was kept
          rows: peopleRows(
            (await m.table("earned", sixMonths, "customer")).sort(byJobs).slice(0, TOP_CUSTOMERS),
            await m.table("kept", sixMonths, "customer"),
          ),
        };

  const earnedValue = earned.value ?? 0;
  const spentValue = spent.value ?? 0;
  const average = earned.jobs === 0 ? null : Math.round(earnedValue / earned.jobs);
  const pct = (v: number, max: number) => (max <= 0 ? 0 : Math.round((v / max) * 100));
  const maxMonth = Math.max(0, ...months.flatMap((x) => [x.earned, x.spent]));
  const maxType = Math.max(0, ...work_types.map((x) => x.value));
  const maxPerson = Math.max(0, ...people.rows.map((x) => x.value));
  const trade =
    (await db.query<{ trade: string }>("SELECT trade FROM shop WHERE id = $1", [shopId]))[0]
      ?.trade ?? "general";
  const typeLabel = (id: string) =>
    id === OTHER_WORK
      ? OTHER_WORK_LABEL
      : (WORK_TYPES[trade as Trade]?.find((t) => t.id === id)?.label ?? OTHER_WORK_LABEL);
  const spoken = await db.query<{ id: number; hi: string }>(
    kind === "team"
      ? `SELECT id, coalesce(name_spoken, name) AS hi FROM "user" WHERE shop_id = $1`
      : `SELECT id, coalesce(name_spoken, name) AS hi FROM customer WHERE shop_id = $1`,
    [shopId],
  );
  const hiOf = new Map(spoken.map((r) => [r.id, r.hi]));
  const lastMonthName = monthLabel(addMonths(month, -1));
  const lastValue = last.value ?? 0;
  // The totals over the range, and each month of it: billed, my cost and profit.
  const [tb, tc] = await Promise.all([m.figure("earned", null), m.figure("spent", null)]);
  const perMonth: NonNullable<Hisaab["totals"]>["months"] = [];
  for (let mm = totalSpan.from.slice(0, 7); mm <= totalSpan.to.slice(0, 7); mm = addMonths(mm, 1)) {
    const full = monthDays(mm, "9999-12-31");
    const days = {
      // biome-ignore lint/complexity/useMathMinMax: ISO date strings; Math.max on them is NaN
      from: full.from < totalSpan.from ? totalSpan.from : full.from,
      // biome-ignore lint/complexity/useMathMinMax: ISO date strings; Math.min on them is NaN
      to: full.to > totalSpan.to ? totalSpan.to : full.to,
    };
    if (first !== null && days.to < first) continue;
    const [b, c] = await Promise.all([m.figure("earned", days), m.figure("spent", days)]);
    const billed = b.value ?? 0;
    const cost = c.value ?? 0;
    perMonth.push({
      month: mm,
      label: monthShort(mm),
      billed,
      cost,
      profit: billed - cost,
      billed_label: inr(billed),
      cost_label: inr(cost),
      profit_label: inr(billed - cost),
      billed_pct: 0,
      cost_pct: 0,
    });
  }
  const maxPer = Math.max(0, ...perMonth.flatMap((x) => [x.billed, x.cost]));
  for (const x of perMonth) {
    x.billed_pct = pct(x.billed, maxPer);
    x.cost_pct = pct(x.cost, maxPer);
  }
  const billedTotal = tb.value ?? 0;
  const costTotal = tc.value ?? 0;
  const monthsAvailable: Hisaab["available_months"] = [];
  if (first !== null)
    for (let ym = today.slice(0, 7); ym >= first.slice(0, 7); ym = addMonths(ym, -1))
      monthsAvailable.push({ month: ym, label: monthLabel(ym) });
  return {
    month,
    earned: {
      value: earnedValue,
      jobs: earned.jobs,
      average,
      last_month: lastValue,
      value_label: inr(earnedValue),
      summary: {
        en: `${jobsLine(earned.jobs).en}${average === null ? "" : ` · ${inr(average)} per job`}`,
        hi: `${jobsLine(earned.jobs).hi}${average === null ? "" : ` · ${inr(average)} प्रति जॉब`}`,
        kn: `${jobsLine(earned.jobs).kn}${average === null ? "" : ` · ಪ್ರತಿ job ${inr(average)}`}`,
        bn: `${jobsLine(earned.jobs).bn}${average === null ? "" : ` · প্রতি job ${inr(average)}`}`,
        ta: `${jobsLine(earned.jobs).ta}${average === null ? "" : ` · ஒரு job ${inr(average)}`}`,
      },
      last_month_line: {
        en: `${lastMonthName.en.split(" ")[0]} ${inr(lastValue)}`,
        hi: `${lastMonthName.hi.split(" ")[0]} ${inr(lastValue)}`,
        kn: `${lastMonthName.kn?.split(" ")[0]} ${inr(lastValue)}`,
        bn: `${lastMonthName.bn?.split(" ")[0]} ${inr(lastValue)}`,
        ta: `${lastMonthName.ta?.split(" ")[0]} ${inr(lastValue)}`,
      },
    },
    spent: {
      value: spentValue,
      kept: earnedValue - spentValue,
      value_label: inr(spentValue),
      kept_label: inr(earnedValue - spentValue),
    },
    pending: {
      value: pending.value ?? 0,
      jobs: pending.jobs,
      value_label: inr(pending.value ?? 0),
      jobs_label: jobsLine(pending.jobs),
    },
    months: months.map((x) => ({
      ...x,
      label: monthShort(x.month),
      earned_label: inr(x.earned),
      spent_label: inr(x.spent),
      earned_pct: pct(x.earned, maxMonth),
      spent_pct: pct(x.spent, maxMonth),
    })),
    work_types: work_types.map((x) => ({
      ...x,
      label: typeLabel(x.type),
      jobs_label: jobsLine(x.jobs),
      value_label: inr(x.value),
      pct: pct(x.value, maxType),
    })),
    people: {
      kind: people.kind,
      rows: people.rows.map((x) => ({
        ...x,
        name_hi: hiOf.get(x.id) ?? x.name,
        jobs_label: jobsLine(x.jobs),
        value_label: inr(x.value),
        cost_label: inr(x.cost),
        profit_label: inr(x.profit),
        pct: pct(x.value, maxPerson),
      })),
    },
    range: rangeLine(thisMonth.from, thisMonth.to),
    totals: {
      from: first ?? today,
      to: today,
      range: rangeLine(first ?? today, today),
      months_from: totalSpan.from,
      months_to: totalSpan.to,
      jobs: tb.jobs,
      billed: billedTotal,
      cost: costTotal,
      profit: billedTotal - costTotal,
      pending: pending.value ?? 0,
      billed_label: inr(billedTotal),
      cost_label: inr(costTotal),
      profit_label: inr(billedTotal - costTotal),
      pending_label: inr(pending.value ?? 0),
      jobs_label: jobsLine(tb.jobs),
      pending_jobs_label: jobsLine(pending.jobs),
      months: perMonth,
    },
    month_label: monthLabel(month),
    available_months: monthsAvailable,
  };
}
