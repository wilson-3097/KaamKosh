// The web Home (layout A): the day of the solo owner and the manager, and a technician's own Home and requests.
// Contract: docs/design/web-home-api.md.
import type {
  HomeDay,
  JobSummary,
  TechHome,
  TechHomeJob,
  TechRequests,
} from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { dayKey } from "../display.ts";
import { notAllowed } from "../errors.ts";
import { lineOrNull, noMoney } from "../noMoney.ts";
import { shopDb } from "../shopdb.ts";
import { addDays, istDay } from "../time.ts";
import type { AuthHook } from "./auth.ts";
import { etag } from "./jobs.ts";

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

export function registerWebHome(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const scoped = (shopId: number) => shopDb(deps.db, shopId, deps.now);

  // Solo and manager: the day's timeline, totals, who owes, jobs with no bill, jobs due today and tomorrow.
  app.get("/api/home/day", { onRequest: authHook, onSend: etag }, async (req): Promise<HomeDay> => {
    if (req.auth.role === "technician") throw notAllowed();
    const shop = scoped(req.auth.shopId);
    const day = istDay(deps.now());
    const tomorrow = addDays(day, 1);
    const [feed, counts, jobs] = await Promise.all([
      shop.dayFeed(),
      shop.todayCounts(),
      shop.listJobs(),
    ]);
    const sum = (kind: string) =>
      feed.filter((f) => f.kind === kind).reduce((n, f) => n + (f.amount ?? 0), 0);

    // One row a customer (a job with no customer is its own row), oldest owing job first.
    const rows = new Map<string, JobSummary[]>();
    for (const j of jobs.filter((x) => x.owed))
      rows.set(`${j.customer_id ?? `job${j.id}`}`, [
        ...(rows.get(`${j.customer_id ?? `job${j.id}`}`) ?? []),
        j,
      ]);
    const since = (j: JobSummary) => dayKey(j.completed_at ?? j.created_at);
    const owed = [...rows.values()]
      .map((js) => {
        const oldest = js.map(since).sort()[0] as string;
        const first = js[0] as JobSummary; // listJobs is newest first
        return {
          customer_id: first.customer_id,
          customer: first.customer,
          customer_hi: first.customer_hi,
          total: js.reduce((n, j) => n + j.due_amount, 0),
          jobs: js.length,
          job_id: first.id,
          oldest_days: Math.max(0, daysBetween(oldest, day)),
        };
      })
      .sort((a, b) => b.oldest_days - a.oldest_days || b.total - a.total);

    return {
      day,
      totals: {
        jobs_done: counts.completed,
        jobs_new: counts.new_jobs,
        updates: counts.updates,
        money_in: sum("payment"),
        money_out: sum("cost"),
      },
      feed,
      owed,
      no_bill: jobs.filter((j) => j.status === "completed" && j.total === 0).slice(0, 20),
      upcoming: jobs
        .filter((j) => j.status !== "completed" && (j.due === day || j.due === tomorrow))
        .sort(
          (a, b) =>
            (a.due ?? "").localeCompare(b.due ?? "") ||
            (a.visit_time ?? "99:99").localeCompare(b.visit_time ?? "99:99"),
        )
        .slice(0, 20),
    };
  });

  // A technician's Home: the jobs given to them. Every job goes through noMoney; the extras carry no money at all.
  app.get("/api/me/home", { onRequest: authHook, onSend: etag }, async (req): Promise<TechHome> => {
    if (req.auth.role !== "technician") throw notAllowed();
    const shop = scoped(req.auth.shopId);
    const day = istDay(deps.now());
    const weekFrom = addDays(day, -6);
    const [extras, all, requests] = await Promise.all([
      shop.techJobs(req.auth.userId, weekFrom),
      shop.listJobs(),
      shop.requestsBy(req.auth.userId),
    ]);
    const extra = new Map(extras.map((e) => [e.id, e]));
    const mine = all.filter((j) => extra.has(j.id)).map(noMoney);
    const jobOf = (j: JobSummary): TechHomeJob => {
      const e = extra.get(j.id) as NonNullable<ReturnType<typeof extra.get>>;
      return {
        job_id: j.id,
        number: j.number,
        status: j.status,
        customer: j.customer,
        customer_hi: j.customer_hi,
        vehicle: j.vehicle,
        vehicle_hi: j.vehicle_hi,
        plate_last4: j.plate_last4,
        place: j.place,
        place_hi: j.place_hi,
        address: null,
        complaint: lineOrNull(e.complaint, true),
        last_update: e.last_update
          ? { at: e.last_update.at, text: lineOrNull(e.last_update.text, true) }
          : null,
        due: j.due,
        visit_time: j.visit_time,
        started_at: e.started_at,
        minutes_spent: e.minutes,
        completed_at: j.completed_at,
        awaiting_ok: j.status === "completed" && !j.confirmed,
        needs_update: j.status === "in_progress" && !e.said_today,
      };
    };
    const doneOn = (j: JobSummary) => (j.completed_at ? istDay(new Date(j.completed_at)) : null);
    const finishedToday = mine
      .filter((j) => doneOn(j) === day)
      .sort((a, b) => (a.completed_at ?? "").localeCompare(b.completed_at ?? ""));
    const open = mine.filter((j) => j.status !== "completed");
    const rank = { in_progress: 0, waiting_parts: 1, new: 2, completed: 3 } as const;
    open.sort(
      (a, b) =>
        rank[a.status] - rank[b.status] ||
        (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
        (a.visit_time ?? "99:99").localeCompare(b.visit_time ?? "99:99") ||
        a.id - b.id,
    );
    const jobs = [...finishedToday, ...open].map(jobOf);
    const week = Array.from({ length: 7 }, (_, i) => addDays(weekFrom, i)).map((d) => ({
      day: d,
      done: mine.filter((j) => doneOn(j) === d).length,
    }));
    return {
      day,
      jobs,
      current: jobs.find((j) => j.status === "in_progress") ?? null,
      next: jobs.find((j) => j.status === "new") ?? null,
      counts: {
        today: jobs.length,
        done_today: finishedToday.length,
        done_week: week.reduce((n, w) => n + w.done, 0),
        needs_update: jobs.filter((j) => j.needs_update).length,
        requests_open: requests.filter((r) => r.decision === "pending").length,
      },
      week,
    };
  });

  // The cost requests a technician sent, with the answer. The amount is never in it.
  app.get(
    "/api/me/requests",
    { onRequest: authHook, onSend: etag },
    async (req): Promise<TechRequests> => {
      if (req.auth.role !== "technician") throw notAllowed();
      const rows = await scoped(req.auth.shopId).requestsBy(req.auth.userId);
      return { requests: rows.map((r) => ({ ...r, text: lineOrNull(r.text, true) })) };
    },
  );
}
