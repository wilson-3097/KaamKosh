// What the phone and the web Home both read for the gap design: the pending-money list (most
// owed first, the server's order and the server's total), the day's figures and the greeting.
import { useBrief, useJobs, useSummary, useToday } from "@/data/queries.js";
import { dayDiff, monthDay } from "@/lib/format.js";

const OWED_FILTER = { payment: "due", sort: "due_high" };

/** The hour of the day in India (0 to 23). */
export function istHour(now = new Date()) {
  const hour = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(now);
  return Number(hour) % 24;
}

/** The greeting key for the hour: morning to 11:59, afternoon to 16:59, else evening. */
export function greetKey(hour) {
  if (hour < 12) return "gap.home.greet.morning";
  if (hour < 17) return "gap.home.greet.afternoon";
  return "gap.home.greet.evening";
}

/**
 * The money still owed. `rows` are the jobs in the server's order (the list has one flat group);
 * `total` is the brief's `pending_total` (the one number of Home, Hisaab and Jobs), never a sum
 * made here.
 */
export function useOwed() {
  const list = useJobs(OWED_FILTER);
  const brief = useBrief();
  const data = list.data;
  const byId = new Map((data?.jobs ?? []).map((job) => [job.id, job]));
  const ids = (data?.groups ?? []).flatMap((group) => group.ids);
  const rows = ids.map((id) => byId.get(id)).filter(Boolean);
  return {
    rows,
    count: data?.shown ?? rows.length,
    total: brief.data?.pending_total ?? null,
    loaded: Boolean(data),
    failed: list.isError && !data,
    error: list.error,
    retry: () => {
      list.refetch();
      brief.refetch();
    },
    fetching: list.isFetching,
  };
}

/** The figures of the "Today" strip: done today, earned today, the owed total, waiting for OK. */
export function useDayFigures() {
  const all = useJobs();
  const today = useToday();
  const summary = useSummary();
  return {
    done: all.data?.counts?.completed_today ?? null,
    earned: today.data?.money ?? null,
    waiting: summary.data?.counts?.to_confirm ?? null,
  };
}

/** "Nov 25", or "today" when the job's day is today: the "Since" of an owed row. */
export function sinceText(t, lang, job, now = new Date()) {
  const stamp = job.completed_at ?? (job.created_at || job.at);
  const when = dayDiff(stamp, now) === 0 ? t("gap.home.today") : monthDay(lang, stamp);
  return job.payment === "partial" ? `${when} · ${t("gap.home.partPaid")}` : when;
}
