import { createHash } from "node:crypto";
import type { CustomerPage, JobList, JobSummary, SayResponse } from "@kaamkosh/shared/types";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Deps } from "../app.ts";
import { MAX_ID, MAX_TEXT_CHARS } from "../config.ts";
import { dayHeader, dayKey } from "../display.ts";
import { ApiException, badRequest, notAllowed, notFound } from "../errors.ts";
import { pdfTable } from "../pdfTable.ts";
import { summaryOf } from "../say/apply.ts";
import { once as onceOn, runConfirm, runDecision, runEdit, runPayment } from "../say/pipeline.ts";
import { shopDb } from "../shopdb.ts";
import { addDays, istDay } from "../time.ts";
import type { AuthHook } from "./auth.ts";
import { applyFilter, type JobFilter, readFilter } from "./jobFilters.ts";
import { clientIdOk } from "./say.ts";

const TABS = [
  "all",
  "awaiting_ok",
  "open",
  "new",
  "in_progress",
  "waiting_parts",
  "late",
  "completed_today",
  "pending",
  "this_week",
  "mine",
] as const;
type Tab = (typeof TABS)[number];
const EDIT_FIELDS = ["customer", "vehicle", "complaint", "amount"] as const;
const DECISIONS = ["approved", "sent_back"] as const;
const REASONS = ["customer_refused", "wrong_amount", "not_needed"] as const;

/** The id of the path: digits, else 400; one that no Postgres integer holds is no row, 404. */
function pathId(req: { params: unknown }): number {
  const raw = (req.params as { id: string }).id;
  if (!/^\d+$/.test(raw)) throw badRequest();
  if (Number(raw) > MAX_ID) throw notFound();
  return Number(raw);
}

/**
 * A weak ETag from a hash of the body, for the screens' 5-second poll: a request whose If-None-Match holds it
 * answers 304 with no body. An onSend hook, so it sees the body exactly as sent.
 */
export async function etag(req: FastifyRequest, reply: FastifyReply, payload: unknown) {
  if (reply.statusCode !== 200 || typeof payload !== "string") return payload;
  const tag = `W/"${createHash("sha1").update(payload).digest("base64url")}"`;
  void reply.header("ETag", tag);
  const asked = req.headers["if-none-match"]?.split(",").map((t) => t.trim()) ?? [];
  if (!asked.includes(tag)) return payload;
  void reply.code(304);
  return "";
}

/** The body's client_id: 1 to 64 characters, else 400. */
function clientIdOf(req: { body: unknown }): string {
  const clientId = (req.body as { client_id?: unknown } | null)?.client_id;
  if (!clientIdOk(clientId)) throw badRequest();
  return clientId;
}

/** The shop's money is not a technician's: a job summary with every figure of it zeroed. */
export const noMoney = (j: JobSummary): JobSummary => ({
  ...j,
  total: 0,
  payment: null,
  paid: 0,
  advance: 0,
  due_amount: 0,
  cost: 0,
  profit: null,
  owed: false,
  labels: { ...j.labels, total: "", paid: "", due_amount: "", payment: null },
});

/** A technician is never told the shop's money: a saved card keeps its words and loses its figures. */
export function hideMoney(res: SayResponse): SayResponse {
  const card = res.card;
  if (card?.kind !== "saved") return res;
  const { parts_cost: _cost, ...rest } = card;
  return { ...res, card: { ...rest, job: noMoney(card.job), old_amount: null } };
}

/** Every job summary inside a response (the summary's tiles, OK list, cost requests) without its money. */
function scrubJobs<T>(x: T): T {
  if (Array.isArray(x)) return x.map(scrubJobs) as T;
  if (x === null || typeof x !== "object") return x;
  const o = x as Record<string, unknown>;
  if ("labels" in o && "due_amount" in o && "cost" in o)
    return noMoney(o as unknown as JobSummary) as T;
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, scrubJobs(v)])) as T;
}

export function registerJobs(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const scoped = (shopId: number) => shopDb(deps.db, shopId, deps.now);
  /** A tap route's once-only rule, keyed on its route. */
  const once = (
    req: FastifyRequest,
    clientId: string,
    run: (token: string) => Promise<SayResponse>,
  ) =>
    onceOn(deps, req.auth, clientId, req.routeOptions.url ?? req.url, run).then((r) =>
      req.auth.role === "technician" ? hideMoney(r) : r,
    );

  // The jobs, newest first. Optional: ?tab=all|open|new|in_progress|waiting_parts|late|completed_today|pending|
  // this_week|mine, and ?q= (a name, vehicle, plate or number). `counts` are always the whole shop's, so the tabs
  // keep their numbers whatever is shown; `groups` are the India-day groups of the rows shown, headers made here.
  app.get("/api/jobs", { onRequest: authHook, onSend: etag }, async (req): Promise<JobList> => {
    const query = req.query as Record<string, string | undefined>;
    const { tab = "all", q = "" } = query;
    if (!TABS.includes(tab as Tab) || q.length > 100) throw badRequest();
    const today = istDay(deps.now());
    const tech = req.auth.role === "technician";
    const filter = readFilter(query, today);
    if (tech) filter.sort = "newest"; // a money order would tell a technician what each job paid
    const all = await scoped(req.auth.shopId).listJobs();
    const me = req.auth.name;
    const weekFrom = addDays(today, -6);
    const is: Record<Tab, (j: JobSummary) => boolean> = {
      all: () => true,
      open: (j) => j.status !== "completed",
      new: (j) => j.status === "new",
      in_progress: (j) => j.status === "in_progress",
      waiting_parts: (j) => j.status === "waiting_parts",
      late: (j) => j.overdue,
      completed_today: (j) => j.completed_at !== null && istDay(new Date(j.completed_at)) === today,
      // pending money is the manager's: a technician's pending tab is empty and counts 0
      pending: (j) => req.auth.role !== "technician" && j.owed,
      // finished and not yet confirmed: the manager's own queue
      awaiting_ok: (j) => req.auth.role === "manager" && j.status === "completed" && !j.confirmed,
      this_week: (j) => dayKey(j.at) >= weekFrom,
      mine: (j) => j.status !== "completed" && j.assignee === me,
    };
    const counts = Object.fromEntries(TABS.map((t) => [t, all.filter(is[t]).length])) as Record<
      Tab,
      number
    >;
    const needle = q.trim().toLowerCase();
    const hay = (j: JobSummary) =>
      [
        j.number,
        j.customer,
        j.customer_hi,
        j.vehicle,
        j.vehicle_hi,
        j.plate_last4,
        j.work?.en,
        j.work?.hi,
      ]
        .filter((x) => x !== null && x !== undefined)
        .join(" ")
        .toLowerCase();
    const found = applyFilter(
      all.filter((j) => is[tab as Tab](j) && (needle === "" || hay(j).includes(needle))),
      filter,
      me ?? "",
    );
    const jobs = tech ? found.map(noMoney) : found;
    const groups: JobList["groups"] = [];
    // a money or oldest-first order is not in day order, so it is one group of its own, not day headers
    if (filter.sort !== "newest" && filter.sort !== "oldest") {
      if (jobs.length)
        groups.push({ day: "", label: { hi: "", en: "" }, ids: jobs.map((j) => j.id) });
      return { jobs, counts, groups };
    }
    for (const j of jobs) {
      const day = dayKey(j.at);
      const g = groups[groups.length - 1];
      if (g && g.day === day) g.ids.push(j.id);
      else groups.push({ day, label: dayHeader(day, today), ids: [j.id] });
    }
    return { jobs, counts, groups };
  });

  // The web Jobs table's "Export": the shop's jobs as a CSV a spreadsheet opens.
  app.get("/api/jobs/export.csv", { onRequest: authHook }, async (req, reply) => {
    // the shop's whole money record is the owner's, as Hisaab is
    if (req.auth.role === "technician") throw notAllowed();
    const query = req.query as Record<string, string | undefined>;
    const filter: JobFilter = readFilter(query, istDay(deps.now()));
    const jobs = applyFilter(await scoped(req.auth.shopId).listJobs(), filter, req.auth.name ?? "");
    const cell = (v: string | number | null) => {
      const s = v === null ? "" : String(v);
      // a formula-looking cell is made text, so a spreadsheet never runs what a customer's name says
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const head = [
      "Job",
      "Date",
      "Customer",
      "Vehicle",
      "Work",
      "Status",
      "Total",
      "Paid",
      "Due",
      "Payment",
    ];
    const rows = jobs.map((j) =>
      [
        j.number,
        j.at.slice(0, 10),
        j.customer,
        j.vehicle,
        j.work?.en ?? "",
        j.status,
        j.total,
        j.paid,
        j.due_amount,
        j.payment ?? "",
      ]
        .map(cell)
        .join(","),
    );
    return reply
      .header("content-type", "text/csv; charset=utf-8")
      .header("content-disposition", 'attachment; filename="kaamkosh-jobs.csv"')
      .send(`${[head.join(","), ...rows].join("\n")}\n`);
  });

  // The same jobs as a PDF: what "Export" downloads. Billed, my cost and profit sit beside what was paid.
  app.get("/api/jobs/export.pdf", { onRequest: authHook }, async (req, reply) => {
    if (req.auth.role === "technician") throw notAllowed();
    const query = req.query as Record<string, string | undefined>;
    const today = istDay(deps.now());
    const filter: JobFilter = readFilter(query, today);
    const jobs = applyFilter(await scoped(req.auth.shopId).listJobs(), filter, req.auth.name ?? "");
    const money = (n: number | null | undefined) => (n ? String(n) : "-");
    const pdf = pdfTable(
      `KaamKosh jobs, ${jobs.length} as on ${today}`,
      ["Job", "Date", "Customer", "Work", "Status", "Billed", "My cost", "Profit", "Paid", "Due"],
      jobs.map((j) => [
        String(j.number),
        j.at.slice(0, 10),
        j.customer ?? "",
        j.work?.en ?? "",
        j.status,
        money(j.total),
        money(j.cost),
        j.cost ? String(j.profit ?? j.total - j.cost) : "-",
        money(j.paid),
        money(j.due_amount),
      ]),
      [4, 8, 14, 30, 9, 8, 8, 8, 8, 8],
      [5, 6, 7, 8, 9],
    );
    return reply
      .header("content-type", "application/pdf")
      .header("content-disposition", 'attachment; filename="kaamkosh-jobs.pdf"')
      .send(pdf);
  });

  app.get("/api/jobs/:id", { onRequest: authHook, onSend: etag }, async (req) => {
    const job = await scoped(req.auth.shopId).getJob(pathId(req));
    if (!job) throw notFound();
    if (req.auth.role !== "technician") return job;
    return {
      ...job,
      job: { ...job.job, ...noMoney(job.job) },
      items: job.items.map((i) => ({ ...i, amount: 0 })),
      cost_items: [],
      breakdown: [],
      // what the technician asked for (an estimate) stays; bills, payments and parts costs go
      timeline: job.timeline.map((t) =>
        t.amount_kind === "estimate" ? t : { ...t, amount: null, old_amount: null },
      ),
      changes: job.changes.filter((c) => c.field !== "amount"),
      earlier: job.earlier.map((e) => ({ ...e, amount: 0 })),
    };
  });

  // The web customer page: every job here, the totals, the newest job in full.
  app.get(
    "/api/customers/:id",
    { onRequest: authHook, onSend: etag },
    async (req): Promise<CustomerPage> => {
      if (req.auth.role === "technician") throw notAllowed(); // the customer's money record is the manager's
      const shop = scoped(req.auth.shopId);
      const id = pathId(req);
      const customer = await shop.customer(id);
      if (!customer) throw notFound();
      const jobs = (await shop.listJobs()).filter((j) => j.customer_id === id);
      const done = jobs.filter((j) => j.status === "completed");
      const first = jobs[0];
      return {
        customer,
        jobs,
        stats: {
          jobs: jobs.length,
          earned: done.reduce((n, j) => n + j.total, 0),
          paid: jobs.reduce((n, j) => n + j.paid, 0),
          pending: jobs.reduce((n, j) => n + j.due_amount, 0),
        },
        latest: first ? await shop.getJob(first.id) : null,
      };
    },
  );

  // Merge customer: the second Sharma ji is the first. Not for a technician.
  app.post("/api/customers/:id/merge", { onRequest: authHook }, async (req) => {
    if (req.auth.role === "technician") throw notAllowed();
    const from = pathId(req);
    const into = (req.body as { into?: unknown } | null)?.into;
    if (typeof into !== "number" || !Number.isInteger(into) || into < 1 || into > MAX_ID)
      throw badRequest();
    // Under the shop lock, in one transaction: a sentence saved meanwhile never meets a half-merged customer.
    const ok = await deps.db.tx(req.auth.shopId, (q) =>
      shopDb(q, req.auth.shopId, deps.now).mergeCustomers(from, into),
    );
    if (!ok) throw notFound();
    return { merged: true, into };
  });

  // P1 item 3: the manager's tiles and today's line.
  app.get("/api/summary", { onRequest: authHook, onSend: etag }, async (req) => {
    const out = await summaryOf(scoped(req.auth.shopId), deps.now());
    // the shop's money is not a technician's: the tiles and the OK list stay, the pending money goes
    if (req.auth.role !== "technician") return out;
    const safe = scrubJobs(out);
    if ("pending" in safe) safe.pending = { total: 0, jobs: [] };
    return safe;
  });

  // P1 item 3: the OK by tap. ConfirmRequest in, SayResponse out, once only per client_id.
  app.post("/api/jobs/:id/confirm", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    return once(req, clientId, (token) => runConfirm(id, clientId, token, req.auth, deps));
  });

  // H1's "All good": the OK on every job awaiting it, as "Sab theek hai" does.
  app.post("/api/jobs/confirm", { onRequest: authHook }, async (req) => {
    const clientId = clientIdOf(req);
    return once(req, clientId, (token) => runConfirm(null, clientId, token, req.auth, deps));
  });

  // P1 item 6: the manager's answer to a cost request. DecisionRequest in, SayResponse out, once per client_id.
  app.post("/api/updates/:id/decision", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    const body = req.body as Partial<Record<string, unknown>>;
    const decision = DECISIONS.find((d) => d === body.decision);
    const reason = REASONS.find((r) => r === body.reason) ?? null;
    // A reason with sent_back and only then.
    if (!decision || (decision === "sent_back") !== (reason !== null)) throw badRequest();
    if (body.reason != null && reason === null) throw badRequest();
    return once(req, clientId, (token) =>
      runDecision(id, decision, reason, clientId, token, req.auth, deps),
    );
  });

  // P1 item 5: the मिले button. PaymentRequest in, SayResponse out, once only per client_id.
  app.post("/api/jobs/:id/payment", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const clientId = clientIdOf(req);
    return once(req, clientId, (token) => runPayment(id, clientId, token, req.auth, deps));
  });

  // P1 item 2: a field fixed by typing. JobEdit in, SayResponse out, once only per client_id like /api/undo.
  app.patch("/api/jobs/:id", { onRequest: authHook }, async (req) => {
    const id = pathId(req);
    const body = req.body as Partial<Record<string, unknown>> | null;
    const field = EDIT_FIELDS.find((f) => f === body?.field);
    // An amount is whole rupees, typed as digits or sent as a number; the others are text.
    const raw = body?.value;
    const value =
      typeof raw === "string"
        ? raw.trim()
        : field === "amount" && typeof raw === "number" && Number.isSafeInteger(raw)
          ? String(raw)
          : "";
    const clientId = clientIdOf(req);
    if (!field || value === "") throw badRequest();
    if (field === "amount" && !/^[1-9]\d{0,8}$/.test(value)) throw badRequest();
    if (Array.from(value).length > MAX_TEXT_CHARS) throw new ApiException(413, "too_large");
    return once(req, clientId, (token) =>
      runEdit(id, { field, value }, clientId, token, req.auth, deps),
    );
  });
}
