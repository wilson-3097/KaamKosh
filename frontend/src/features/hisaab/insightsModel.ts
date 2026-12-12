// What the Insights page reads: the chart (always the default answer, so the six bars never move) and the
// headline for the month picked with ?month=. Pure helpers take `today` so tests can pin it.
import { useSearchParams } from "react-router-dom";
import { useHisaab } from "@/data/queries.js";
import { istDay } from "@/lib/format.js";
import { validMonth } from "./web/hisaabParts.jsx";

/** shortcut: mirrors the server's money-month rule (backend time.ts moneyMonthFrom); change both together. */
export function inThirtyDays(asked: string | null, today: string = istDay()): boolean {
  return asked === null && Number(today.slice(8)) <= 7;
}

/** The first of the last 30 days, "YYYY-MM-DD". */
export function thirtyDaysFrom(today: string = istDay()): string {
  return istDay(new Date(Date.parse(`${today}T00:00:00Z`) - 29 * 86_400_000));
}

/** Axis ceiling and step for the tallest bar: about four steps, 1, 2, 2.5 or 5 times a power of ten. */
export function niceAxis(max: number): { top: number; step: number } {
  if (!(max > 0)) return { top: 1, step: 1 };
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((k) => k * mag >= raw) ?? 10) * mag;
  return { top: Math.ceil(max / step) * step, step };
}

export function useInsights() {
  const [params, setParams] = useSearchParams();
  const chart = useHisaab();
  const today = istDay();
  const current: string | undefined = chart.data?.month;
  const raw = params.get("month");
  // Checked against the clock, not the chart, so a picked month is asked at once.
  const asked = validMonth(raw, today.slice(0, 7)) ? raw : null;
  // No ?month= is the same query as the chart: one request.
  const view = useHisaab(asked ?? undefined);
  const thirty = inThirtyDays(asked, today);
  return {
    chart,
    view,
    current,
    asked,
    thirty,
    today,
    /** The month a bar or tab is pressed for; none in the 30-day view, whose headline is no bar. */
    selected: thirty ? null : (asked ?? current ?? null),
    pick: (month: string) => setParams({ month }),
  };
}
