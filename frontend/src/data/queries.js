// The reads of the app, as hooks: each a thin `useQuery` on a seam call. A page does not write
// its own, so a key, a poll and an option live in one place. Saves are the pages' own
// `useMutation`s; after a save the voice provider invalidates these keys.

import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { filterKey } from "@/api/filters.js";
import { api } from "@/api/index.js";
import { useSession } from "@/session/index.jsx";
import { costRequestsOf } from "./derive.js";
import { KEYS } from "./keys.js";

/** How often a list or a job asks again, where the server says the screen refreshes (5 s). */
export const REFRESH_MS = 5000;

/** The poll of a read: on only when the account has the `refresh` feature. */
function usePollMs() {
  const { me } = useSession();
  return (me?.features ?? []).includes("refresh") ? REFRESH_MS : false;
}

/**
 * The shop's jobs: the whole list, or filtered (see data/jobFilters.js). The answer has `jobs`,
 * the tab `counts` of the whole shop, the day `groups` and `shown`. With no filters the key is
 * `["jobs"]`, as it always was; filtered lists are `["jobs", <query>]`. Switching filters keeps
 * the old list on screen until the new one is in.
 * @param {import("@/api/filters.js").JobFilters} [filters]
 */
export function useJobs(filters) {
  const refetchInterval = usePollMs();
  const filtered = filterKey(filters) !== "";
  return useQuery({
    queryKey: filtered ? KEYS.jobsFiltered(filters) : KEYS.jobs,
    queryFn: () => api.jobs(filters),
    refetchInterval,
    placeholderData: filtered ? keepPreviousData : undefined,
  });
}

/** One job in full; waits for a whole-number id. */
export function useJob(id) {
  const refetchInterval = usePollMs();
  const number = Number(id);
  return useQuery({
    queryKey: KEYS.job(number),
    queryFn: () => api.job(number),
    enabled: Number.isInteger(number) && number > 0,
    refetchInterval,
  });
}

/** The home page's numbers: a manager's counts and lists, or a solo worker's money. */
export function useSummary() {
  return useQuery({ queryKey: KEYS.summary, queryFn: () => api.summary() });
}

/** The person's finished work and the link they share. */
export function useMyWork() {
  return useQuery({ queryKey: KEYS.mywork, queryFn: () => api.myWork() });
}

/** The public page behind a shared link. */
export function usePassport(token) {
  return useQuery({
    queryKey: KEYS.passport(token),
    queryFn: () => api.passport(token),
    enabled: Boolean(token),
  });
}

/** The accounts of a month ("YYYY-MM"; this month when none), or of the days `span` { from, to }. Switching month keeps the old page up. */
export function useHisaab(month, span) {
  return useQuery({
    queryKey: KEYS.hisaab(month, span),
    queryFn: () => api.hisaab({ month, from: span?.from, to: span?.to }),
    placeholderData: keepPreviousData,
  });
}

/** The accounts chat, fetched again every time its page opens. */
export function useChat() {
  return useQuery({ queryKey: KEYS.chat, queryFn: () => api.chat(), refetchOnMount: "always" });
}

/** A customer's page. */
export function useCustomer(id) {
  const number = Number(id);
  return useQuery({
    queryKey: KEYS.customer(number),
    queryFn: () => api.customer(number),
    enabled: Number.isInteger(number) && number > 0,
  });
}

/**
 * "Try saying" sentences for a screen: `{ screen, hints: [{ say, why }] }`.
 * @param {"first_run" | "jobs" | "job" | "hisaab" | "ask"} screen
 * @param {{ enabled?: boolean }} [options] false waits (for example until the panel opens)
 */
export function useHints(screen, { enabled = true } = {}) {
  return useQuery({
    queryKey: KEYS.hints(screen),
    queryFn: () => api.hints(screen),
    enabled: Boolean(screen) && enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/** The day of a solo owner or a manager: the feed, who owes, jobs with no bill, jobs due. A technician is refused. */
export function useHomeDay({ enabled = true } = {}) {
  const refetchInterval = usePollMs();
  return useQuery({
    queryKey: KEYS.homeDay,
    queryFn: () => api.homeDay(),
    enabled,
    refetchInterval,
  });
}

/** The morning line under the greeting: `{ line, due_today, late, pending_total, pending_jobs, say }`. */
export function useBrief() {
  return useQuery({ queryKey: KEYS.brief, queryFn: () => api.brief() });
}

/** The value strip: `{ sentences, jobs_saved, money, taps_saved, line, month }`. */
export function useToday() {
  return useQuery({ queryKey: KEYS.today, queryFn: () => api.today() });
}

/**
 * The words the shop taught the app. Only for a manager or a solo worker: a technician's read is
 * refused, so pass `enabled: false` for them.
 * @param {{ enabled?: boolean }} [options]
 */
export function useWords({ enabled = true } = {}) {
  return useQuery({
    queryKey: KEYS.words,
    queryFn: () => api.words(),
    enabled,
    retry: false,
  });
}

/**
 * The bill or reminder message of a job, ready to copy or send. Read when `enabled` (open the
 * preview sheet, then turn it on); the text is the server's.
 * @param {number | string} jobId
 * @param {"bill" | "remind"} kind
 * @param {{ lang?: "hi" | "en", enabled?: boolean }} [options]
 */
export function useBill(jobId, kind, { lang, enabled = true } = {}) {
  const number = Number(jobId);
  return useQuery({
    queryKey: KEYS.bill(number, kind, lang),
    queryFn: () => api.bill(number, kind, { lang }),
    enabled: enabled && Number.isInteger(number) && number > 0,
    retry: false,
  });
}

/** What the server offers before anyone is signed in (is sign-up one of them). */
export function useHealth() {
  return useQuery({
    queryKey: KEYS.health,
    queryFn: () => api.health(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** The trade id of the passport's trade line, by its English label. */
export function tradeIdOf(label) {
  const en = String(label?.en ?? "").toLowerCase();
  if (en === "electrician") return "electrician";
  if (en === "vehicle technician") return "vehicle";
  return "general";
}

/**
 * A solo account's trade, which `Me` does not carry: read from the person's own passport.
 * `{ label: Line | null, id: "electrician" | "vehicle" | "general" }`.
 */
export function useTrade() {
  const { me } = useSession();
  return useQuery({
    queryKey: KEYS.trade,
    queryFn: async () => {
      const work = await api.myWork();
      const passport = await api.passport(work.passport_token);
      return { label: passport.trade ?? null, id: tradeIdOf(passport.trade) };
    },
    enabled: me?.shop?.kind === "solo",
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * The cost requests a manager has not answered, found by reading every open job.
 * @param {import("@/api/types.js").JobSummary[]} openJobs
 * @returns {{ requests, loading, failed, fetching, retry }}
 */
export function usePendingCostRequests(openJobs) {
  return useQueries({
    queries: (openJobs ?? []).map((job) => ({
      queryKey: KEYS.job(job.id),
      queryFn: () => api.job(job.id),
    })),
    combine: (results) => ({
      requests: costRequestsOf(results.map((r) => r.data)),
      loading: results.some((r) => r.isPending),
      failed: results.some((r) => r.isError && !r.data),
      fetching: results.some((r) => r.isFetching),
      retry: () => {
        for (const r of results) if (r.isError) r.refetch();
      },
    }),
  });
}
