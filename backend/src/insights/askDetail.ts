// The extras of an Ask answer (design 6.7, owner feedback 12 Dec): a trend, the period before, parts against
// revenue, the best and worst jobs, who owes and for how long. Every number is counted by metrics.ts after the
// number check, so the answer's sentence is unchanged and nothing here is written by a model. Words are made by the
// app (redesignAsk.js); only days, ids, names and numbers go out. Runs inside the same READ ONLY transaction.
import type { AskDetail, InsightQuery, InsightResult, Measure } from "@kaamkosh/shared/types";
import { addDays, istDay } from "../time.ts";
import type { Answer, AskCtx } from "./ask.ts";
import { addMonths, type Days, type Filter, type Metrics } from "./metrics.ts";

const DAY_MS = 86_400_000;
const MAX_OWED = 8;
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
const weekStart = (day: string) =>
  addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

/** The follow-up ids for an answer, three at most; the app words them (redesignAsk.js, saved.ts). */
export function followupsFor(result: InsightResult, focus: Measure, by: string): string[] {
  if (result.kind === "compare") return ["by_type", "owed", "profit_this"];
  if (result.kind === "series") return ["compare", "by_type", "owed"];
  if (result.kind === "table") {
    if (result.measure === "pending") return ["earned_this", "profit_this", "customers"];
    if (by === "work_type") return ["customers", "compare", "owed"];
    if (by === "customer") return ["by_type", "owed", "earned_this"];
    return ["owed", "by_type", "earned_this"];
  }
  if (focus === "pending") return ["earned_this", "profit_this", "customers"];
  if (focus === "kept") return ["by_type", "compare", "owed"];
  return ["compare", "profit_this", "owed"];
}

/** The period before: the same days of the month before for a span inside one month starting on the 1st, else the
 * same number of days just before. */
function before(span: Days): Days {
  const month = span.from.slice(0, 7);
  if (span.from.endsWith("-01") && span.to.slice(0, 7) === month) {
    const prev = addMonths(month, -1);
    const last = addDays(`${month}-01`, -1);
    const same = `${prev}-${span.to.slice(8)}`;
    return { from: `${prev}-01`, to: same < last ? same : last };
  }
  const n = daysBetween(span.from, span.to) + 1;
  return { from: addDays(span.from, -n), to: addDays(span.from, -1) };
}

async function trendOf(m: Metrics, measure: Measure, span: Days, f: Filter) {
  const len = daysBetween(span.from, span.to) + 1;
  const unit: "day" | "week" | "month" = len <= 31 ? "day" : len <= 140 ? "week" : "month";
  const key = (day: string) =>
    unit === "day" ? day : unit === "week" ? weekStart(day) : day.slice(0, 7);
  const sums = new Map<string, number>();
  for (const r of await m.byDay(measure, span, f))
    sums.set(key(r.key), (sums.get(key(r.key)) ?? 0) + (r.value ?? 0));
  const points: { at: string; value: number }[] = [];
  for (let d = span.from; d <= span.to; d = addDays(d, 1)) {
    const at = key(d);
    if (points[points.length - 1]?.at !== at) points.push({ at, value: sums.get(at) ?? 0 });
  }
  return { unit, points };
}

/** `a` with its detail, or `a` as it was when anything fails: the extras never turn an answer into an error. */
export async function enrich(a: Answer, q: InsightQuery, m: Metrics, ctx: AskCtx): Promise<Answer> {
  const result = a.result;
  if (!result) return a;
  try {
    const focus: Measure = q.measures.includes("kept") ? "kept" : (q.measures[0] as Measure);
    const f: Filter = {
      ...(q.filter.customer_ref ? { customer_id: Number(q.filter.customer_ref.slice(1)) } : {}),
      ...(q.filter.technician_ref
        ? { technician_id: Number(q.filter.technician_ref.slice(1)) }
        : {}),
      ...(q.filter.work_type ? { work_type: q.filter.work_type } : {}),
      ...(q.filter.payment ? { payment: q.filter.payment } : {}),
    };
    const detail: AskDetail = {
      focus,
      followups: followupsFor(result, focus, q.group_by),
    };
    const p = "period" in result ? result.period : null;
    const span: Days | null = p ? { from: p.from, to: p.to } : null;
    const first = await m.firstDay();
    // all dates: "who owes" with no period said
    const anyDate = q.period === null && focus === "pending";

    if (focus === "pending" && (result.kind === "figures" || result.kind === "table")) {
      const rows = await m.table("pending", anyDate ? null : span, "customer", f);
      const owed = rows
        .filter((r) => (r.value ?? 0) > 0)
        .map((r) => ({
          id: /^\d+$/.test(r.key) ? Number(r.key) : null,
          name: r.key === "none" ? null : r.label,
          jobs: r.jobs,
          value: r.value ?? 0,
          days: r.since ? Math.max(0, daysBetween(istDay(new Date(r.since)), ctx.today)) : 0,
        }));
      detail.owed = owed.slice(0, MAX_OWED);
      detail.total = {
        value: owed.reduce((n, r) => n + r.value, 0),
        jobs: owed.reduce((n, r) => n + r.jobs, 0),
      };
    } else if (result.kind === "figures" && span) {
      const trendMeasure: Measure = focus === "average" ? "earned" : focus;
      const t = await trendOf(m, trendMeasure, span, f);
      if (t.points.length >= 2) {
        detail.trend = t;
        const best = t.points.reduce((x, y) => (y.value > x.value ? y : x));
        if (best.value > 0) detail.best = best;
      }
      const prev = before(span);
      if (first !== null && prev.to >= first) {
        // biome-ignore lint/complexity/useMathMinMax: ISO date strings
        const from = prev.from < first ? first : prev.from;
        const g = await m.figure(focus, { from, to: prev.to }, f);
        if (g.jobs > 0 && g.value !== null) detail.prev = { from, to: prev.to, value: g.value };
      }
      if (focus === "earned" || focus === "kept" || focus === "spent") {
        const e = await m.figure("earned", span, f);
        const s = await m.figure("spent", span, f);
        detail.parts = { revenue: e.value ?? 0, cost: s.value ?? 0 };
      }
      if (focus === "kept") {
        const all = (await m.jobProfits(span, f))
          .map((j) => ({ ...j, profit: j.revenue - j.cost }))
          .sort((x, y) => y.profit - x.profit || x.id - y.id);
        const top = all.slice(0, 3);
        const low = all
          .slice(3)
          .reverse()
          .slice(0, Math.min(3, all.length - 3));
        detail.jobs = { top, low };
      }
    } else if (result.kind === "table") {
      const by = q.group_by as "work_type" | "customer" | "technician" | "payment";
      const rows = await m.table(
        result.measure === "jobs" ? "earned" : result.measure,
        span,
        by,
        f,
      );
      const live = rows.filter((r) => r.value !== null && (r.jobs > 0 || (r.value ?? 0) !== 0));
      detail.total = {
        value: live.reduce((n, r) => n + (r.value ?? 0), 0),
        jobs: live.reduce((n, r) => n + r.jobs, 0),
      };
    }
    return { ...a, result: { ...result, detail } as InsightResult };
  } catch {
    return a;
  }
}
