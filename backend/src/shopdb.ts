// kn, bn, ta: draft, needs native review.
// The shop-scoped accessor (design section 7). Every query about jobs, customers and updates goes through here
// and carries the shop id, so an id from another shop behaves exactly like an id that does not exist.
// Handlers build one from `request.auth.shopId`; to run several methods in one transaction, build it
// on the `Db` that `db.tx` hands out.
import type { Line } from "@kaamkosh/shared/strings";
import type {
  ByTechnician,
  ChangeItem,
  DayFeedItem,
  JobDetail,
  JobStatus,
  JobSummary,
  TimelineItem,
} from "@kaamkosh/shared/types";
import { ACTIVE_HOURS } from "./config.ts";
import type { Db } from "./db.ts";
import { clock, dayHeader, dayKey, dueLine, inr, PAYMENT_LINE, STATUS_LINE } from "./display.ts";
import { isOwed } from "./owed.ts";
import { recomputeJob } from "./recompute.ts";
import { indicScript } from "./say/names.ts";
import type { Pair, Pairs, RefEntry } from "./say/types.ts";
import { istDay, istDayStartUtc } from "./time.ts";

export type ShopInfo = { id: number; name: string; kind: "solo" | "team" };

export type ShopDb = {
  shop(): Promise<ShopInfo>;
  listJobs(): Promise<JobSummary[]>;
  /** The one definition of "involved": the live jobs given to this user, made by them, or with an update of theirs. */
  involvedJobIds(userId: number): Promise<Set<number>>;
  /** null for an unknown id and for another shop's id alike; a deleted job is also null. */
  getJob(id: number): Promise<JobDetail | null>;

  // Finding the job (design 5, Task C1)
  /** Every vehicle, and every customer with no vehicle, most recently active first (design 4.2). */
  entries(): Promise<RefEntry[]>;
  members(): Promise<{ id: number; name: string; name_spoken: string | null }[]>;
  /** The shop's technicians with their open jobs, for the assign picker. */
  technicians(): Promise<{ id: number; name: string; name_hi: string; open: number }[]>;
  /** A job's live parts-cost rows (amount_kind cost), oldest first. */
  costUpdates(jobId: number): Promise<{ id: number; amount: number }[]>;
  /** A job's live money-received notes with an amount (amount_kind payment), newest first. */
  receivedNotes(jobId: number): Promise<{ id: number; amount: number }[]>;
  /** A job's live notes that say the bill (charged, total, or a payment still owed) with an amount, newest first. */
  billNotes(jobId: number): Promise<{ id: number; amount: number }[]>;
  /** A job's live cost items with the cost update that owns each, oldest first. */
  costLines(jobId: number): Promise<
    {
      id: number;
      update_id: number;
      description: string;
      amount: number;
      update_amount: number;
      has_status: boolean;
    }[]
  >;
  jobNumbers(): Promise<number[]>;
  /** Design 5.2: not completed, or completed within ACTIVE_HOURS; not-completed first, then newest. */
  activeJobsOf(ref: string): Promise<{ id: number; status: JobStatus }[]>;
  jobByNumber(n: number): Promise<number | null>;
  /** A job of this shop that is not deleted, with the names a reply needs. */
  jobFacts(jobId: number): Promise<JobFacts | null>;

  // Writing (Task C3). The caller runs these inside one transaction.
  insertCustomer(c: {
    name: string;
    spoken: string | null;
    place?: string | null;
    placeSpoken?: string | null;
  }): Promise<number>;
  /** Takes the next job number of the shop. */
  /** The customer page and merge (web). */
  customer(id: number): Promise<{
    id: number;
    name: string;
    name_hi: string;
    place: string | null;
    place_hi: string | null;
    phone: string | null;
    since: string | null;
  } | null>;
  /** Moves every job and vehicle of `from` to `into` and removes `from`; false when either is not in this shop. */
  mergeCustomers(from: number, into: number): Promise<boolean>;
  /** Phase 5: remembers a spelling of a customer's or vehicle's name; at most five, the oldest goes first. */
  addAlias(entity: "customer" | "machine", id: number, alias: string): Promise<void>;
  removeAlias(entity: "customer" | "machine", id: number, alias: string): Promise<void>;
  /** Every remembered spelling of the shop, for its owner to see. */
  learnedWords(): Promise<
    { entity: "customer" | "vehicle"; id: number; name: string; alias: string }[]
  >;
  insertJob(j: NewJob): Promise<{ id: number; number: number }>;
  /** The clock time of the next visit ("10:00"), said with the work. */
  setVisitTime(jobId: number, time: string): Promise<void>;
  insertMachine(m: {
    customerId: number;
    label: string;
    spoken: string | null;
    plateLast4: string | null;
  }): Promise<number>;
  /** The customer of this shop's machine, or null. */
  machineCustomer(machineId: number): Promise<number | null>;
  insertUpdate(u: NewUpdate): Promise<number>;
  /** The priced tasks of an update (its line items). */
  insertItems(
    jobId: number,
    updateId: number,
    items: { description: string; amount: number }[],
    kind?: "charge" | "cost",
  ): Promise<void>;
  /** A job's live cost items, oldest first. */
  costItems(jobId: number): Promise<{ id: number; description: string; amount: number }[]>;
  /** A job's live line items, oldest first. */
  items(
    jobId: number,
  ): Promise<{ id: number; description: string; amount: number; minutes: number | null }[]>;
  /** True when the job already has a live charged or total amount (reply 3 is added for the next one). */
  hasPricedUpdate(jobId: number): Promise<boolean>;
  summary(jobId: number): Promise<JobSummary>;
  /** Re-derives the job's status, total, payment and completed time. */
  recompute(jobId: number): Promise<void>;

  /** The job's live updates, oldest first, each with the manager's answer to it and whether its sentence made the job. */
  liveUpdates(jobId: number): Promise<LiveUpdate[]>;

  // Undo (Task C5)
  markUpdateDeleted(updateId: number, byUserId: number, at: Date): Promise<void>;
  markJobDeleted(jobId: number, byUserId: number, at: Date): Promise<void>;
  /** Any update, live or removed, on the job with an id above `updateId`, but for the `ignore` ids. */
  hasUpdatesAfter(jobId: number, updateId: number, ignore?: number[]): Promise<boolean>;

  // Correction (P1 item 2). Every field write goes through setField, which logs the old value.
  /** The newest live update of the job with `field` set; by `userId` when given. */
  updateWith(
    jobId: number,
    field: UpdateField,
    userId: number | null,
  ): Promise<{ id: number; value: string; decided: boolean } | null>;
  setField(
    entity: Entity,
    id: number,
    field: string,
    value: string | number | null,
    byUserId: number,
    at: Date,
  ): Promise<{ logId: number; old: string | null }>;
  /** Puts back the old value of a change_log row of this shop, logging that too. */
  revertChange(logId: number, byUserId: number, at: Date): Promise<number>;
  /** Any change_log row on the job, its updates, its customer or its machine with an id above `logId`, but for `ignore`. */
  changedAfter(jobId: number, logId: number, ignore?: number[]): Promise<boolean>;
  /** The update has been corrected since it was saved (any change_log row on it). */
  updateCorrected(updateId: number): Promise<boolean>;
  /** A manager answered one of these updates, or an update behind one of these change_log rows (P1 item 6). */
  decidedAny(updateIds: number[], logIds: number[]): Promise<boolean>;
  /** What an undo compares later: the newest change_log id, and the job's confirmed_at. */
  undoMark(jobId: number): Promise<{ log_max: number; confirmed_at: string | null }>;
  maxUpdateId(jobId: number): Promise<number>;

  // The manager's OK (P1 item 3)
  /** Marks a completed, unconfirmed job confirmed; false when it was not one. */
  confirm(jobId: number, byUserId: number, at: Date): Promise<boolean>;
  /** Withdraws this user's OK from the jobs; returns how many lost it. */
  unconfirm(jobIds: number[], byUserId: number): Promise<number>;

  // Money (P1 item 5) and the manager's summary
  /** The newest live job of an entry ("v" or "c" ref) that is completed, or whose payment is not yet received:
   * pending, or never said (design 5.4). */
  newestJobOf(ref: string, which: "completed" | "pending" | "any"): Promise<number | null>;
  /** The customer's newest job made or completed on this India day, with whether a manager confirmed it. */
  todayJobOf(customerId: number): Promise<{ id: number; confirmed: boolean } | null>;
  /** The jobs of a vehicle ("v" ref) or a customer ("c" ref or id) with money still due, oldest first. */
  pendingJobsOf(by: "machine" | "customer", id: number): Promise<{ id: number; due: number }[]>;
  /** The job's total against the shop's usual total for the same kind of work (at least five other jobs), or null. */
  typicalTotal(jobId: number): Promise<{ total: number; usual: number } | null>;
  /** Whether this amount was saved as a payment on the job after `since` (a payment said twice). */
  recentPayment(
    by: "job" | "customer",
    id: number,
    amount: number,
    since: string,
  ): Promise<boolean>;
  /** Each technician, and anyone else with open jobs, with their open jobs, most first (H1). */
  byTechnician(): Promise<ByTechnician[]>;
  /** The day's timeline (web Home): what was said, billed, paid, finished and answered on this India day, oldest first. */
  dayFeed(): Promise<DayFeedItem[]>;
  /** A technician's jobs for the Home route: the ones given to them not finished, and finished since `weekFrom`. */
  techJobs(userId: number, weekFrom: string): Promise<TechJobRow[]>;
  /** The cost requests this user sent, newest first, with the manager's answer. */
  requestsBy(userId: number): Promise<RequestRow[]>;

  /** What happened on this India day: jobs opened, updates saved, jobs completed. */
  todayCounts(): Promise<{ new_jobs: number; updates: number; completed: number }>;
  /** The cost requests waiting for the manager, oldest first, with the job and who asked (never answered ones). */
  costRequests(): Promise<
    {
      update_id: number;
      job_id: number;
      author: string;
      author_hi: string;
      at: string;
      amount: number | null;
      text: Line | null;
    }[]
  >;

  // Cost requests (P1 item 6)
  /** An update of this shop's live job, with its decision ("pending": an unanswered request), or null. */
  costRequest(updateId: number): Promise<{
    id: number;
    job_id: number;
    decision: "pending" | "approved" | "sent_back" | null;
  } | null>;
  /** The shop's unanswered cost requests on live jobs, newest first (voice-first plan, Phase 1a). */
  pendingCostRequests(): Promise<{ id: number; job_id: number; amount: number | null }[]>;
  /** Answers a pending request; false when it was not one. */
  decide(
    updateId: number,
    decision: "approved" | "sent_back",
    reason: string | null,
    byUserId: number,
    at: Date,
  ): Promise<boolean>;

  // History (Task C4)
  historyJobs(target: { machineId: number } | { customerId: number }): Promise<HistoryJob[]>;
};

export type UpdateField = "amount" | "status" | "work_done" | "diagnosis";
export type Entity = "update" | "job" | "customer" | "machine";
// The only columns a correction may write, per entity. Nothing else is ever interpolated into SQL.
const EDITABLE: Record<Entity, { table: string; fields: string[] }> = {
  // deleted_at: a parts cost set by typing replaces the old cost rows, and an undo brings them back
  update: {
    table: "job_update",
    fields: ["amount", "status", "work_done", "diagnosis", "deleted_at"],
  },
  // assigned_to and due_date: set by voice, "Raju ko do" and "kal tak" (voice-first plan, Phase 1a)
  job: { table: "job", fields: ["complaint", "assigned_to", "due_date", "deleted_at"] },
  customer: {
    table: "customer",
    fields: ["name", "name_spoken", "phone", "place", "place_spoken"],
  },
  machine: { table: "machine", fields: ["label", "label_spoken", "plate_last4"] },
};

export type LiveUpdate = {
  id: number;
  user_id: number;
  created_at: string;
  transcript: string | null;
  diagnosis: string | null;
  work_done: string | null;
  needs: string | null;
  amount: number | null;
  translations: Pairs;
  decision: "pending" | "approved" | "sent_back" | null;
  made_job: boolean;
};

/** What the technician Home needs of a job beyond its JobSummary. Money-free: minutes are minutes. */
export type TechJobRow = {
  id: number;
  complaint: Line | null;
  started_at: string | null;
  minutes: number | null;
  last_update: { at: string; text: Line | null } | null;
  said_today: boolean;
};
export type RequestRow = {
  update_id: number;
  job_id: number;
  number: number;
  customer: string | null;
  customer_hi: string | null;
  vehicle: string | null;
  vehicle_hi: string | null;
  text: Line | null;
  at: string;
  decision: "pending" | "approved" | "sent_back";
  reason: string | null;
  decided_at: string | null;
  decided_by: string | null;
  decided_by_hi: string | null;
};

export type JobFacts = {
  id: number;
  number: number;
  status: JobStatus;
  customer_id: number | null;
  customer: string | null;
  customer_spoken: string | null;
  machine_id: number | null;
  vehicle: string | null;
  vehicle_spoken: string | null;
  plate_last4: string | null;
  place: string | null;
  complaint: string | null;
  confirmed: boolean;
  confirmed_at: string | null;
};

export type NewJob = {
  customerId: number | null;
  machineId: number | null;
  complaint: string | null;
  complaintT?: Pair | null;
  assignedTo: number | null;
  createdBy: number;
  at: Date;
  due?: string | null; // YYYY-MM-DD
  isRepeat?: boolean;
  visitTime?: string | null; // HH:MM
};

export type NewUpdate = {
  jobId: number;
  userId: number;
  transcript: string;
  diagnosis: string | null;
  work: string | null;
  needs: string | null;
  amount: number | null;
  kind: "charged" | "estimate" | "total" | "payment" | "cost" | null;
  payment: "received" | "pending" | null;
  status: "in_progress" | "waiting_parts" | "completed" | null;
  chosenBy: "named" | "page" | "recent" | "choice" | null;
  source: string;
  at: Date;
  translations?: Pairs;
  /** The language it was said in, when known. */
  lang?: string | null;
};

/** A live job of a vehicle or customer with its live updates, oldest first. */
export type HistoryJob = {
  id: number;
  number: number;
  status: JobStatus;
  complaint: string | null;
  complaint_t: Pair | null;
  created_at: string;
  updates: {
    id: number;
    author: string;
    author_hi: string;
    at: string;
    transcript: string;
    diagnosis: string | null;
    work_done: string | null;
    needs: string | null;
    amount: number | null;
    amount_kind: "charged" | "estimate" | "total" | "payment" | "cost" | null;
    payment: "received" | "pending" | null;
    status: JobStatus | null;
    translations: Pairs;
  }[];
};

// ---------------------------------------------------------------- text in both scripts (gap doc D1)

/** A raw text and its checked pair as a Line: a missing side is the raw text as said. */
export function lineOf(raw: string | null, p: Pair | null | undefined): Line | null {
  if (raw === null) return null;
  const line: Line = { hi: p?.hi ?? raw, en: p?.en ?? raw };
  // text the system wrote ("₹2400 received") carries kn, bn and ta; text a person said has none and stays as said
  if (p?.kn !== undefined) line.kn = p.kn;
  if (p?.bn !== undefined) line.bn = p.bn;
  if (p?.ta !== undefined) line.ta = p.ta;
  // words said in Kannada, Bengali or Tamil letters are that screen's own text, as said
  const own = indicScript(raw);
  if (own !== null && line[own] === undefined) line[own] = raw;
  return line;
}
const joinLines = (lines: (Line | null)[]): Line | null => {
  const ls = lines.filter((l): l is Line => l !== null);
  if (ls.length === 0) return null;
  const joined: Line = { hi: ls.map((l) => l.hi).join(", "), en: ls.map((l) => l.en).join(", ") };
  // never half a sentence in one language: kn, bn and ta join only when every part has them
  for (const l of ["kn", "bn", "ta"] as const)
    if (ls.every((x) => x[l] !== undefined)) joined[l] = ls.map((x) => x[l]).join(", ");
  return joined;
};
type Texts = {
  diagnosis: string | null;
  work_done: string | null;
  needs: string | null;
  translations: Pairs;
};
/** `{what}` of an update: the work done, else the finding, then the need if one was said. */
export function whatLine(u: Texts): Line | null {
  const t = u.translations;
  const main =
    u.work_done !== null ? lineOf(u.work_done, t.work_done) : lineOf(u.diagnosis, t.diagnosis);
  return joinLines([main, lineOf(u.needs, t.needs)]);
}

/** A row of SUMMARY_SQL: a JobSummary's columns, and those the summary is made from or the job page adds. */
type SummaryRow = Omit<JobSummary, "at" | "work"> & {
  last_at: string;
  complaint: string | null;
  complaint_t: Pair | null;
  w_work: string | null;
  w_diagnosis: string | null;
  w_needs: string | null;
  w_t: Pairs | null;
  customer_id: number | null;
  machine_id: number | null;
  place: string | null;
  place_hi: string | null;
};

/** A cost request (P1 item 6) is an update with a need and an estimate in a team shop: its decision
 * column stays null ("pending") until the manager answers. Needs `u` (job_update) and `s` (its shop). */
const DECISION_SQL = `coalesce(u.decision, CASE WHEN u.needs IS NOT NULL AND u.amount_kind = 'estimate'
  AND s.kind = 'team' AND u.deleted_at IS NULL THEN 'pending' END)`;

const SUMMARY_SQL = `
  SELECT j.id, j.number, c.name AS customer, coalesce(c.name_spoken, c.name) AS customer_hi,
         m.label AS vehicle, coalesce(m.label_spoken, m.label) AS vehicle_hi, m.plate_last4, j.status, j.total,
         j.payment, j.paid, j.advance, GREATEST(j.total - j.paid, 0) AS due_amount,
         coalesce((SELECT sum(cu.amount) FROM job_update cu WHERE cu.job_id = j.id AND cu.deleted_at IS NULL
                    AND cu.amount_kind = 'cost'), 0)::int AS cost, j.visit_time,
         j.due_date AS due, j.is_repeat, a.name AS assignee,
         coalesce(a.name_spoken, a.name) AS assignee_hi,
         (j.due_date IS NOT NULL AND j.due_date < $2::date AND j.status <> 'completed') AS overdue,
         (j.confirmed_at IS NOT NULL) AS confirmed, cb.name AS confirmed_by,
         coalesce(cb.name_spoken, cb.name) AS confirmed_by_hi, j.confirmed_at, j.completed_at, j.created_at,
         coalesce((SELECT max(u.created_at) FROM job_update u WHERE u.job_id = j.id AND u.deleted_at IS NULL),
                  j.created_at) AS last_at,
         lw.work_done AS w_work, lw.diagnosis AS w_diagnosis, lw.needs AS w_needs, lw.translations AS w_t,
         j.complaint, j.complaint_t, j.customer_id, j.machine_id, c.place, coalesce(c.place_spoken, c.place) AS place_hi
    FROM job j
    LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
    LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
    LEFT JOIN "user" a ON a.id = j.assigned_to
    LEFT JOIN "user" cb ON cb.id = j.confirmed_by
    LEFT JOIN LATERAL (
      SELECT u.work_done, u.diagnosis, u.needs, u.translations FROM job_update u
       WHERE u.job_id = j.id AND u.deleted_at IS NULL
         AND (u.work_done IS NOT NULL OR u.diagnosis IS NOT NULL OR u.needs IS NOT NULL)
       ORDER BY u.id DESC LIMIT 1) lw ON true`;

function toSummary(
  {
    last_at,
    complaint,
    complaint_t,
    w_work,
    w_diagnosis,
    w_needs,
    w_t,
    machine_id: _m,
    ...row
  }: SummaryRow,
  today: string,
): JobSummary {
  const title = (en: boolean) => {
    const who = en ? row.customer : row.customer_hi;
    const what = en ? row.vehicle : row.vehicle_hi;
    return `${row.number} ${[who, what].filter(Boolean).join(" · ")}`.trim();
  };
  return {
    ...row,
    at: last_at,
    cost: Number(row.cost),
    // below zero it is a loss; with a cost and nothing charged (the money never came) the loss is the whole cost
    profit: Number(row.cost) > 0 ? row.total - Number(row.cost) : null,
    owed: isOwed({
      due_amount: Number(row.due_amount),
      payment: row.payment,
      completed_at: row.completed_at,
    }),
    labels: {
      total: inr(row.total),
      paid: inr(row.paid),
      due_amount: inr(row.due_amount),
      day: dayHeader(dayKey(last_at), today),
      time: clock(last_at),
      due: dueLine(row.due, today),
      status: STATUS_LINE[row.status],
      payment: row.payment ? PAYMENT_LINE[row.payment] : null,
      late: row.overdue ? { en: "Late", hi: "लेट", kn: "ತಡ", bn: "দেরি", ta: "தாமதம்" } : null,
      title: { en: title(true), hi: title(false) },
    },
    // The newest live update's {what}; a job with none shows its complaint (G1).
    work:
      w_t !== null
        ? whatLine({ work_done: w_work, diagnosis: w_diagnosis, needs: w_needs, translations: w_t })
        : lineOf(complaint, complaint_t),
  };
}

/** The items and the cost items joined by task name ("fan" charged 800 and "Fan" cost 300 is one row), in the order said. */
export function breakdownOf(
  items: { description: string; amount: number }[],
  costItems: { description: string; amount: number }[],
): JobDetail["breakdown"] {
  const rows = new Map<string, JobDetail["breakdown"][number]>();
  const row = (task: string) => {
    const key = task.trim().toLowerCase();
    const have = rows.get(key) ?? { task: task.trim(), charged: null, cost: null };
    rows.set(key, have);
    return have;
  };
  for (const i of items) row(i.description).charged = (row(i.description).charged ?? 0) + i.amount;
  for (const c of costItems) row(c.description).cost = (row(c.description).cost ?? 0) + c.amount;
  return [...rows.values()];
}

export function shopDb(db: Db, shopId: number, now: () => Date): ShopDb {
  const today = () => istDay(now());

  // An update whose amount was corrected no longer matches its items: they are hidden, and an undo brings them back.
  const itemsOf = (jobId: number) =>
    db.query<{ id: number; description: string; amount: number; minutes: number | null }>(
      `SELECT i.id, i.description, i.amount, i.minutes FROM job_item i
         JOIN job j ON j.id = i.job_id
         JOIN job_update u ON u.id = i.update_id
        WHERE i.job_id = $1 AND j.shop_id = $2 AND i.deleted_at IS NULL AND u.deleted_at IS NULL AND i.kind = 'charge'
          AND (SELECT coalesce(sum(x.amount), 0) FROM job_item x WHERE x.update_id = i.update_id AND x.deleted_at IS NULL) = u.amount
        ORDER BY i.id`,
      [jobId, shopId],
    );

  const costItemsOf = (jobId: number) =>
    db.query<{ id: number; description: string; amount: number }>(
      `SELECT i.id, i.description, i.amount FROM job_item i
         JOIN job j ON j.id = i.job_id
         JOIN job_update u ON u.id = i.update_id
        WHERE i.job_id = $1 AND j.shop_id = $2 AND i.deleted_at IS NULL AND u.deleted_at IS NULL AND i.kind = 'cost'
        ORDER BY i.id`,
      [jobId, shopId],
    );

  // Previous and Next on the job page: the shop's live jobs just before and after by number.
  const neighborsOf = async (number: number) => {
    const rows = await db.query<{ prev_id: number | null; next_id: number | null }>(
      `SELECT (SELECT id FROM job WHERE shop_id = $1 AND deleted_at IS NULL AND number < $2 ORDER BY number DESC LIMIT 1) AS prev_id,
              (SELECT id FROM job WHERE shop_id = $1 AND deleted_at IS NULL AND number > $2 ORDER BY number LIMIT 1) AS next_id`,
      [shopId, number],
    );
    return rows[0] ?? { prev_id: null, next_id: null };
  };
  const visitNumberOf = async (jobId: number, machineId: number) =>
    Number(
      (
        await db.query<{ n: number }>(
          `SELECT count(*) AS n FROM job WHERE shop_id = $1 AND machine_id = $2 AND deleted_at IS NULL
              AND (created_at, id) <= (SELECT created_at, id FROM job WHERE id = $3)`,
          [shopId, machineId, jobId],
        )
      )[0]?.n ?? 1,
    );

  // The customer's other live jobs, newest first: "Earlier here" on the job page.
  const earlierOf = (jobId: number, customerId: number) =>
    db.query<{ id: number; number: number; at: string; work: string | null; amount: number }>(
      `SELECT j.id, j.number, coalesce(j.completed_at, j.created_at) AS at, j.total AS amount,
              (SELECT coalesce(u.work_done, u.diagnosis) FROM job_update u
                WHERE u.job_id = j.id AND u.deleted_at IS NULL AND coalesce(u.work_done, u.diagnosis) IS NOT NULL
                ORDER BY u.id DESC LIMIT 1) AS work
         FROM job j
        WHERE j.shop_id = $2 AND j.customer_id = $3 AND j.id <> $1 AND j.deleted_at IS NULL
        ORDER BY coalesce(j.completed_at, j.created_at) DESC, j.id DESC LIMIT 5`,
      [jobId, shopId, customerId],
    );

  // A shop's name and kind never change, so one read serves every caller of this accessor.
  let info: Promise<ShopInfo> | undefined;
  function shop(): Promise<ShopInfo> {
    info ??= db
      .query<ShopInfo>("SELECT id, name, kind FROM shop WHERE id = $1", [shopId])
      .then((rows) => {
        if (!rows[0]) throw new Error(`shop ${shopId} does not exist`);
        return rows[0];
      });
    return info;
  }

  /** Throws unless the job is this shop's: a write must never reach another shop's row. */
  async function ownJob(jobId: number): Promise<void> {
    const rows = await db.query("SELECT 1 FROM job WHERE id = $1 AND shop_id = $2", [
      jobId,
      shopId,
    ]);
    if (rows.length === 0) throw new Error(`job ${jobId} is not in shop ${shopId}`);
  }

  async function jobFacts(jobId: number): Promise<JobFacts | null> {
    const rows = await db.query<JobFacts>(
      `SELECT j.id, j.number, j.status, j.customer_id, c.name AS customer, c.name_spoken AS customer_spoken,
              j.machine_id, m.label AS vehicle, m.label_spoken AS vehicle_spoken, m.plate_last4, c.place, j.complaint,
              (j.confirmed_at IS NOT NULL) AS confirmed, j.confirmed_at
         FROM job j
         LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
         LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
        WHERE j.shop_id = $1 AND j.id = $2 AND j.deleted_at IS NULL`,
      [shopId, jobId],
    );
    return rows[0] ?? null;
  }

  const setField: ShopDb["setField"] = async (entity, id, field, value, byUserId, at) => {
    const { table, fields } = EDITABLE[entity];
    if (!fields.includes(field)) throw new Error(`not an editable field: ${entity}.${field}`);
    const scope =
      entity === "update" ? "job_id IN (SELECT id FROM job WHERE shop_id = $2)" : "shop_id = $2";
    const old = (
      await db.query<{ v: string | null }>(
        `SELECT ${field}::text AS v FROM ${table} WHERE id = $1 AND ${scope}`,
        [id, shopId],
      )
    )[0];
    if (!old) throw new Error(`${entity} ${id} is not in shop ${shopId}`);
    // The pair of a changed text no longer translates it: drop it, and the API shows the new raw text (D1).
    const stale =
      entity === "update" && (field === "work_done" || field === "diagnosis")
        ? `, translations = translations - '${field}'`
        : entity === "job" && field === "complaint"
          ? ", complaint_t = NULL"
          : "";
    await db.query(`UPDATE ${table} SET ${field} = $3${stale} WHERE id = $1 AND ${scope}`, [
      id,
      shopId,
      value,
    ]);
    const log = await db.query<{ id: number }>(
      `INSERT INTO change_log (entity, entity_id, field, old_value, new_value, changed_by, changed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [entity, id, field, old.v, value === null ? null : String(value), byUserId, at.toISOString()],
    );
    return { logId: (log[0] as { id: number }).id, old: old.v };
  };

  return {
    shop,

    async listJobs() {
      // ONE statement (P1 item 4: phones poll it every 5 s). Team: not-completed first, then completed, each by
      // latest activity, newest first. Solo: newest first. Latest activity: the newest live update, else creation.
      const rows = await db.query<SummaryRow>(
        `${SUMMARY_SQL} JOIN shop s ON s.id = j.shop_id
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL
          ORDER BY (s.kind = 'team' AND j.status = 'completed'),
                   CASE WHEN s.kind = 'team'
                        THEN coalesce((SELECT max(u.created_at) FROM job_update u
                                        WHERE u.job_id = j.id AND u.deleted_at IS NULL), j.created_at)
                        ELSE j.created_at END DESC,
                   j.id DESC`,
        [shopId, today()],
      );
      return rows.map((r) => toSummary(r, today()));
    },

    async involvedJobIds(userId) {
      const rows = await db.query<{ id: number }>(
        `SELECT j.id FROM job j
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL
            AND (j.assigned_to = $2 OR j.created_by = $2
                 OR EXISTS (SELECT 1 FROM job_update u
                             WHERE u.job_id = j.id AND u.user_id = $2 AND u.deleted_at IS NULL))`,
        [shopId, userId],
      );
      return new Set(rows.map((r) => r.id));
    },

    async getJob(id) {
      const rows = await db.query<SummaryRow>(
        `${SUMMARY_SQL} WHERE j.shop_id = $1 AND j.id = $3 AND j.deleted_at IS NULL`,
        [shopId, today(), id],
      );
      const row = rows[0];
      if (!row) return null;
      const rawTimeline = await db.query<
        Omit<
          TimelineItem,
          | "transcript_t"
          | "diagnosis_t"
          | "work_done_t"
          | "needs_t"
          | "kind"
          | "text"
          | "work"
          | "old_amount"
          | "changed_by"
          | "changed_by_hi"
        > & { translations: Pairs }
      >(
        `SELECT u.id, w.name AS author, coalesce(w.name_spoken, w.name) AS author_hi, u.created_at AS at,
                u.transcript, u.diagnosis, u.work_done, u.needs, u.amount, u.amount_kind, u.payment, u.status,
                d.name AS deleted_by, coalesce(d.name_spoken, d.name) AS deleted_by_hi, u.deleted_at,
                ${DECISION_SQL} AS decision, u.reason, dd.name AS decided_by,
                coalesce(dd.name_spoken, dd.name) AS decided_by_hi, u.decided_at, u.translations, u.source, u.lang
           FROM job_update u JOIN "user" w ON w.id = u.user_id LEFT JOIN "user" d ON d.id = u.deleted_by
                LEFT JOIN "user" dd ON dd.id = u.decided_by JOIN shop s ON s.id = $2
          WHERE u.job_id = $1 ORDER BY u.id DESC`,
        [row.id, shopId],
      );
      const changes = await db.query<ChangeItem>(
        // The API's field names (a name is `customer`, a label `vehicle`); the spoken forms that go with a typed
        // name are not shown.
        `SELECT l.id, CASE WHEN l.entity = 'update' THEN l.entity_id END AS update_id,
                CASE l.entity WHEN 'customer' THEN 'customer' WHEN 'machine' THEN 'vehicle' ELSE l.field END AS field,
                l.old_value, l.new_value, w.name AS by, coalesce(w.name_spoken, w.name) AS by_hi, l.changed_at AS at
           FROM change_log l JOIN "user" w ON w.id = l.changed_by
          WHERE ((l.entity = 'job' AND l.entity_id = $1)
             OR (l.entity = 'update' AND l.entity_id IN (SELECT id FROM job_update WHERE job_id = $1))
             OR (l.entity = 'customer' AND l.entity_id = $2)
             OR (l.entity = 'machine' AND l.entity_id = $3))
            AND l.field NOT IN ('name_spoken', 'label_spoken')
          ORDER BY l.id DESC`,
        [row.id, row.customer_id, row.machine_id],
      );
      // Each update's amount corrections, for the struck-through figure: the first one's old value (the amount as
      // first said) and the newest one's author. Rows come newest first.
      const corrected = new Map<number, { first: ChangeItem; latest: ChangeItem }>();
      for (const c of changes)
        if (c.field === "amount" && c.update_id !== null)
          corrected.set(c.update_id, { first: c, latest: corrected.get(c.update_id)?.latest ?? c });
      const timeline: TimelineItem[] = rawTimeline.map(({ translations: t, ...u }) => {
        const fix = corrected.get(u.id);
        const old = fix?.first.old_value == null ? Number.NaN : Number(fix.first.old_value);
        // A correction that an undo put back leaves nothing to strike through.
        const struck = Number.isFinite(old) && old !== u.amount ? fix : undefined;
        const [diagnosis_t, work_done_t, needs_t] = [
          lineOf(u.diagnosis, t.diagnosis),
          lineOf(u.work_done, t.work_done),
          lineOf(u.needs, t.needs),
        ];
        const transcript_t = lineOf(u.transcript, t.transcript);
        return {
          ...u,
          transcript_t,
          diagnosis_t,
          work_done_t,
          needs_t,
          kind: u.decision === null ? "update" : "cost_request",
          text:
            transcript_t && (transcript_t.hi !== "" || transcript_t.en !== "")
              ? transcript_t
              : null,
          work: joinLines([work_done_t ?? diagnosis_t, needs_t]),
          old_amount: struck ? old : null,
          changed_by: struck?.latest.by ?? null,
          changed_by_hi: struck?.latest.by_hi ?? null,
        };
      });
      const items = await itemsOf(id);
      const costItems = await costItemsOf(id);
      return {
        job: {
          ...toSummary(row, today()),
          complaint: row.complaint,
          complaint_t: lineOf(row.complaint, row.complaint_t),
          place: row.place,
          place_hi: row.place_hi,
          visit_number:
            row.machine_id === null ? null : await visitNumberOf(row.id, row.machine_id),
        },
        timeline,
        // timeline is newest first by id, and the heard line is the newest spoken one, as the page picks it
        heard_id:
          timeline.find((u) => u.deleted_at === null && u.source !== "typed" && u.transcript.trim())
            ?.id ?? null,
        changes,
        items,
        cost_items: costItems,
        breakdown: breakdownOf(items, costItems),
        neighbors: await neighborsOf(row.number),
        earlier: row.customer_id === null ? [] : await earlierOf(row.id, row.customer_id),
      };
    },

    async entries() {
      const since = new Date(now().getTime() - ACTIVE_HOURS * 3_600_000).toISOString();
      const rows = await db.query<
        RefEntry & { activity: string; due_sum: number | null; due_since: Date | string | null }
      >(
        `SELECT 'v' || m.id AS ref, c.name AS customer, c.name_spoken AS customer_spoken, c.place,
                m.label AS vehicle, m.label_spoken AS vehicle_spoken, c.aliases AS customer_aliases,
                m.aliases AS vehicle_aliases, m.plate_last4,
                act.number AS job_number, act.status,
                coalesce((SELECT max(u.created_at) FROM job_update u JOIN job j ON j.id = u.job_id
                           WHERE j.machine_id = m.id AND u.deleted_at IS NULL),
                         (SELECT max(j.created_at) FROM job j WHERE j.machine_id = m.id),
                         '1970-01-01') AS activity,
                (SELECT sum(j.total - j.paid)::int FROM job j
                  WHERE j.machine_id = m.id AND j.deleted_at IS NULL AND j.total > j.paid) AS due_sum,
                (SELECT min(j.created_at) FROM job j
                  WHERE j.machine_id = m.id AND j.deleted_at IS NULL AND j.total > j.paid) AS due_since
           FROM machine m
           JOIN customer c ON c.id = m.customer_id AND c.shop_id = m.shop_id
           LEFT JOIN LATERAL (
             SELECT j.number, j.status FROM job j
              WHERE j.machine_id = m.id AND j.shop_id = m.shop_id AND j.deleted_at IS NULL
                AND (j.status <> 'completed' OR j.completed_at >= $2)
              ORDER BY (j.status = 'completed'), j.id DESC LIMIT 1) act ON true
          WHERE m.shop_id = $1
         UNION ALL
         SELECT 'c' || c.id, c.name, c.name_spoken, c.place, NULL, NULL, c.aliases, '{}'::text[], NULL, NULL, NULL,
                coalesce((SELECT max(u.created_at) FROM job_update u JOIN job j ON j.id = u.job_id
                           WHERE j.customer_id = c.id AND u.deleted_at IS NULL),
                         (SELECT max(j.created_at) FROM job j WHERE j.customer_id = c.id),
                         '1970-01-01'),
                (SELECT sum(j.total - j.paid)::int FROM job j
                  WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.total > j.paid),
                (SELECT min(j.created_at) FROM job j
                  WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.total > j.paid)
           FROM customer c
          WHERE c.shop_id = $1 AND NOT EXISTS (SELECT 1 FROM machine m WHERE m.customer_id = c.id)
         ORDER BY activity DESC, ref`,
        [shopId, since],
      );
      // what is still owed and for how long: told to the model, so a payment finds the old job
      return rows.map(({ activity: _activity, due_sum, due_since, ...entry }) => ({
        ...entry,
        ...(due_sum !== null &&
          due_since !== null && {
            due: due_sum,
            age_days: Math.max(
              0,
              Math.floor((now().getTime() - new Date(due_since).getTime()) / 86_400_000),
            ),
          }),
      }));
    },

    async members() {
      return db.query<{ id: number; name: string; name_spoken: string | null }>(
        'SELECT id, name, name_spoken FROM "user" WHERE shop_id = $1 ORDER BY id',
        [shopId],
      );
    },

    async technicians() {
      return db.query<{ id: number; name: string; name_hi: string; open: number }>(
        `SELECT u.id, u.name, coalesce(u.name_spoken, u.name) AS name_hi,
                (SELECT count(*)::integer FROM job j WHERE j.assigned_to = u.id AND j.shop_id = u.shop_id
                    AND j.deleted_at IS NULL AND j.status <> 'completed') AS open
           FROM "user" u WHERE u.shop_id = $1 AND u.role = 'technician' ORDER BY u.id`,
        [shopId],
      );
    },

    async costUpdates(jobId) {
      return db.query<{ id: number; amount: number }>(
        `SELECT u.id, u.amount FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL AND u.amount_kind = 'cost'
          ORDER BY u.id`,
        [jobId, shopId],
      );
    },

    async receivedNotes(jobId) {
      return db.query<{ id: number; amount: number }>(
        `SELECT u.id, u.amount FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL AND u.amount_kind = 'payment'
            AND u.payment = 'received' AND u.amount IS NOT NULL
          ORDER BY u.id DESC`,
        [jobId, shopId],
      );
    },

    async billNotes(jobId) {
      return db.query<{ id: number; amount: number }>(
        `SELECT u.id, u.amount FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL AND u.amount IS NOT NULL
            AND (u.amount_kind IN ('charged', 'total') OR (u.amount_kind = 'payment' AND u.payment = 'pending'))
          ORDER BY u.id DESC`,
        [jobId, shopId],
      );
    },

    async costLines(jobId) {
      return db.query<{
        id: number;
        update_id: number;
        description: string;
        amount: number;
        update_amount: number;
        has_status: boolean;
      }>(
        `SELECT i.id, i.update_id, i.description, i.amount, u.amount AS update_amount,
                u.status IS NOT NULL AS has_status FROM job_item i
           JOIN job j ON j.id = i.job_id
           JOIN job_update u ON u.id = i.update_id
          WHERE i.job_id = $1 AND j.shop_id = $2 AND i.deleted_at IS NULL AND u.deleted_at IS NULL
            AND i.kind = 'cost'
          ORDER BY i.id`,
        [jobId, shopId],
      );
    },

    async jobNumbers() {
      const rows = await db.query<{ number: number }>(
        "SELECT number FROM job WHERE shop_id = $1 AND deleted_at IS NULL ORDER BY number",
        [shopId],
      );
      return rows.map((r) => r.number);
    },

    async activeJobsOf(ref) {
      const id = Number(ref.slice(1));
      if (!Number.isInteger(id) || (ref[0] !== "v" && ref[0] !== "c")) return [];
      const since = new Date(now().getTime() - ACTIVE_HOURS * 3_600_000).toISOString();
      const column = ref[0] === "v" ? "machine_id" : "customer_id";
      return db.query<{ id: number; status: JobStatus }>(
        `SELECT id, status FROM job
          WHERE shop_id = $1 AND ${column} = $2 AND deleted_at IS NULL
            AND (status <> 'completed' OR completed_at >= $3)
          ORDER BY (status = 'completed'), id DESC`,
        [shopId, id, since],
      );
    },

    async jobByNumber(n) {
      const rows = await db.query<{ id: number }>(
        "SELECT id FROM job WHERE shop_id = $1 AND number = $2 AND deleted_at IS NULL",
        [shopId, n],
      );
      return rows[0]?.id ?? null;
    },

    jobFacts,

    async insertCustomer(c) {
      const rows = await db.query<{ id: number }>(
        `INSERT INTO customer (shop_id, name, name_spoken, place, place_spoken)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [shopId, c.name, c.spoken, c.place ?? null, c.placeSpoken ?? null],
      );
      return (rows[0] as { id: number }).id;
    },

    async insertJob(j) {
      // The caller holds the shop's advisory lock, so max + 1 cannot be taken twice.
      const rows = await db.query<{ id: number; number: number }>(
        `INSERT INTO job (shop_id, number, customer_id, machine_id, complaint, assigned_to, created_by, created_at,
                          due_date, is_repeat, complaint_t, visit_time)
         VALUES ($1, (SELECT coalesce(max(number), 0) + 1 FROM job WHERE shop_id = $1), $2, $3, $4, $5, $6, $7, $8, $9,
                 $10, $11)
         RETURNING id, number`,
        [
          shopId,
          j.customerId,
          j.machineId,
          j.complaint,
          j.assignedTo,
          j.createdBy,
          j.at.toISOString(),
          j.due ?? null,
          j.isRepeat ?? false,
          j.complaint !== null && j.complaintT ? JSON.stringify(j.complaintT) : null,
          j.visitTime ?? null,
        ],
      );
      return rows[0] as { id: number; number: number };
    },

    async customer(id) {
      const rows = await db.query<{
        id: number;
        name: string;
        name_hi: string;
        place: string | null;
        place_hi: string | null;
        phone: string | null;
        since: string | null;
      }>(
        `SELECT c.id, c.name, coalesce(c.name_spoken, c.name) AS name_hi, c.place, coalesce(c.place_spoken, c.place) AS place_hi,
                c.phone, (SELECT min(j.created_at) FROM job j WHERE j.customer_id = c.id AND j.deleted_at IS NULL) AS since
           FROM customer c WHERE c.id = $1 AND c.shop_id = $2`,
        [id, shopId],
      );
      return rows[0] ?? null;
    },

    async mergeCustomers(from, into) {
      const both = await db.query("SELECT id FROM customer WHERE shop_id = $1 AND id IN ($2, $3)", [
        shopId,
        from,
        into,
      ]);
      if (from === into || both.length !== 2) return false;
      await db.query("UPDATE job SET customer_id = $3 WHERE shop_id = $1 AND customer_id = $2", [
        shopId,
        from,
        into,
      ]);
      await db.query(
        "UPDATE machine SET customer_id = $3 WHERE shop_id = $1 AND customer_id = $2",
        [shopId, from, into],
      );
      // The spellings the shop fixed for either customer stay with the one that is left.
      await db.query(
        `UPDATE customer SET aliases = (
           SELECT coalesce(array_agg(x), '{}') FROM (
             SELECT DISTINCT x FROM unnest(aliases || (SELECT aliases FROM customer WHERE id = $3 AND shop_id = $1)) x
             LIMIT 5) t)
          WHERE shop_id = $1 AND id = $2`,
        [shopId, into, from],
      );
      await db.query("DELETE FROM customer WHERE shop_id = $1 AND id = $2", [shopId, from]);
      return true;
    },

    async removeAlias(entity, id, alias) {
      const table = entity === "customer" ? "customer" : "machine";
      await db.query(
        `UPDATE ${table} SET aliases = array_remove(aliases, $3::text) WHERE shop_id = $1 AND id = $2`,
        [shopId, id, alias],
      );
    },

    async learnedWords() {
      return db.query(
        `SELECT 'customer' AS entity, c.id, c.name, a AS alias FROM customer c, unnest(c.aliases) a WHERE c.shop_id = $1
         UNION ALL
         SELECT 'vehicle', m.id, m.label, a FROM machine m, unnest(m.aliases) a WHERE m.shop_id = $1
         ORDER BY 1, 2, 4`,
        [shopId],
      );
    },

    async addAlias(entity, id, alias) {
      const table = entity === "customer" ? "customer" : "machine";
      await db.query(
        `UPDATE ${table} SET aliases = CASE
           WHEN $3 = ANY(aliases) THEN aliases
           ELSE (aliases || $3::text)[greatest(1, cardinality(aliases) + 1 - 4):] END
          WHERE shop_id = $1 AND id = $2`,
        [shopId, id, alias.trim()],
      );
    },

    async setVisitTime(jobId, time) {
      await db.query("UPDATE job SET visit_time = $3 WHERE id = $1 AND shop_id = $2", [
        jobId,
        shopId,
        time,
      ]);
    },

    async insertMachine(m) {
      const rows = await db.query<{ id: number }>(
        `INSERT INTO machine (shop_id, customer_id, label, label_spoken, plate_last4)
         SELECT $1, id, $3, $4, $5 FROM customer WHERE id = $2 AND shop_id = $1 RETURNING id`,
        [shopId, m.customerId, m.label, m.spoken, m.plateLast4],
      );
      const row = rows[0];
      if (!row) throw new Error(`customer ${m.customerId} is not in shop ${shopId}`);
      return row.id;
    },

    async machineCustomer(machineId) {
      const rows = await db.query<{ customer_id: number }>(
        "SELECT customer_id FROM machine WHERE id = $1 AND shop_id = $2",
        [machineId, shopId],
      );
      return rows[0]?.customer_id ?? null;
    },

    async insertUpdate(u) {
      // One statement: the row is written only when the job is this shop's.
      const rows = await db.query<{ id: number }>(
        `INSERT INTO job_update (job_id, user_id, transcript, diagnosis, work_done, needs, amount, amount_kind,
                                 payment, status, chosen_by, source, created_at, translations,
                                 decision, decided_by, decided_at, lang)
         SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
                -- a manager's own cost request has nobody else to wait for: it is approved by them
                CASE WHEN me.role = 'manager' AND $6::text IS NOT NULL AND $8 = 'estimate' THEN 'approved' END,
                CASE WHEN me.role = 'manager' AND $6::text IS NOT NULL AND $8 = 'estimate' THEN $2::int END,
                CASE WHEN me.role = 'manager' AND $6::text IS NOT NULL AND $8 = 'estimate' THEN $13::timestamptz END,
                $16::text
           FROM (SELECT $2::int AS id) x LEFT JOIN "user" me ON me.id = x.id
          WHERE EXISTS (SELECT 1 FROM job WHERE id = $1 AND shop_id = $15)
         RETURNING id`,
        [
          u.jobId,
          u.userId,
          u.transcript,
          u.diagnosis,
          u.work,
          u.needs,
          u.amount,
          u.kind,
          u.payment,
          u.status,
          u.chosenBy,
          u.source,
          u.at.toISOString(),
          JSON.stringify(u.translations ?? {}),
          shopId,
          u.lang ?? null,
        ],
      );
      if (!rows[0]) throw new Error(`job ${u.jobId} is not in shop ${shopId}`);
      return rows[0].id;
    },

    async insertItems(jobId, updateId, items, kind = "charge") {
      for (const it of items)
        await db.query(
          `INSERT INTO job_item (job_id, update_id, description, amount, kind)
           SELECT $1, $2, $3, $4, $6 WHERE EXISTS (SELECT 1 FROM job WHERE id = $1 AND shop_id = $5)`,
          [jobId, updateId, it.description, it.amount, shopId, kind],
        );
    },

    costItems: (jobId) => costItemsOf(jobId),

    items: (jobId) => itemsOf(jobId),

    async hasPricedUpdate(jobId) {
      const rows = await db.query(
        `SELECT 1 FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL AND u.amount_kind IN ('charged', 'total') LIMIT 1`,
        [jobId, shopId],
      );
      return rows.length > 0;
    },

    async summary(jobId) {
      const rows = await db.query<SummaryRow>(`${SUMMARY_SQL} WHERE j.shop_id = $1 AND j.id = $3`, [
        shopId,
        today(),
        jobId,
      ]);
      if (!rows[0]) throw new Error(`job ${jobId} is not in shop ${shopId}`);
      return toSummary(rows[0], today());
    },

    async recompute(jobId) {
      await ownJob(jobId);
      await recomputeJob(db, jobId);
    },

    async markUpdateDeleted(updateId, byUserId, at) {
      await db.query(
        `UPDATE job_update SET deleted_at = $3, deleted_by = $4
          WHERE id = $1 AND job_id IN (SELECT id FROM job WHERE shop_id = $2)`,
        [updateId, shopId, at.toISOString(), byUserId],
      );
    },

    async markJobDeleted(jobId, byUserId, at) {
      await db.query(
        "UPDATE job SET deleted_at = $3, deleted_by = $4 WHERE id = $1 AND shop_id = $2",
        [jobId, shopId, at.toISOString(), byUserId],
      );
    },

    async hasUpdatesAfter(jobId, updateId, ignore = []) {
      const rows = await db.query<{ n: number }>(
        `SELECT count(*) AS n FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.id > $3 AND u.id <> ALL($4::int[])`,
        [jobId, shopId, updateId, ignore],
      );
      return (rows[0]?.n ?? 0) > 0;
    },

    async updateWith(jobId, field, userId) {
      if (!EDITABLE.update.fields.includes(field)) throw new Error(`not a field: ${field}`);
      const rows = await db.query<{ id: number; value: string; decided: boolean }>(
        `SELECT u.id, u.${field}::text AS value, (u.decision IS NOT NULL) AS decided
           FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL AND u.${field} IS NOT NULL
            AND u.amount_kind IS DISTINCT FROM 'cost' -- a parts cost (P1 item 10) is never the amount corrected
            AND ($3::integer IS NULL OR u.user_id = $3)
          ORDER BY u.id DESC LIMIT 1`,
        [jobId, shopId, userId],
      );
      return rows[0] ?? null;
    },

    setField,

    async revertChange(logId, byUserId, at) {
      const row = (
        await db.query<{
          entity: Entity;
          entity_id: number;
          field: string;
          old_value: string | null;
        }>("SELECT entity, entity_id, field, old_value FROM change_log WHERE id = $1", [logId])
      )[0];
      if (!row) throw new Error(`no change ${logId}`);
      // setField checks that the row is this shop's before writing.
      return (await setField(row.entity, row.entity_id, row.field, row.old_value, byUserId, at))
        .logId;
    },

    async changedAfter(jobId, logId, ignore = []) {
      const rows = await db.query(
        `SELECT 1 FROM change_log l JOIN job j ON j.id = $1 AND j.shop_id = $2
          WHERE l.id > $3 AND l.id <> ALL($4::int[])
            AND ((l.entity = 'job' AND l.entity_id = j.id)
              OR (l.entity = 'update' AND l.entity_id IN (SELECT id FROM job_update WHERE job_id = j.id))
              OR (l.entity = 'customer' AND l.entity_id = j.customer_id)
              OR (l.entity = 'machine' AND l.entity_id = j.machine_id))
          LIMIT 1`,
        [jobId, shopId, logId, ignore],
      );
      return rows.length > 0;
    },

    async confirm(jobId, byUserId, at) {
      const rows = await db.query(
        `UPDATE job SET confirmed_by = $3, confirmed_at = $4
          WHERE id = $1 AND shop_id = $2 AND status = 'completed' AND confirmed_at IS NULL AND deleted_at IS NULL
          RETURNING id`,
        [jobId, shopId, byUserId, at.toISOString()],
      );
      return rows.length > 0;
    },

    async unconfirm(jobIds, byUserId) {
      const rows = await db.query(
        `UPDATE job SET confirmed_by = NULL, confirmed_at = NULL
          WHERE id = ANY($1::int[]) AND shop_id = $2 AND confirmed_by = $3 RETURNING id`,
        [jobIds, shopId, byUserId],
      );
      return rows.length;
    },

    async updateCorrected(updateId) {
      const rows = await db.query(
        `SELECT 1 FROM change_log l JOIN job_update u ON u.id = l.entity_id JOIN job j ON j.id = u.job_id
          WHERE l.entity = 'update' AND l.entity_id = $1 AND j.shop_id = $2 LIMIT 1`,
        [updateId, shopId],
      );
      return rows.length > 0;
    },

    async decidedAny(updateIds, logIds) {
      const rows = await db.query(
        `SELECT 1 FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE j.shop_id = $1 AND u.decision IS NOT NULL
            AND (u.id = ANY($2::int[])
              OR u.id IN (SELECT entity_id FROM change_log WHERE entity = 'update' AND id = ANY($3::int[])))
          LIMIT 1`,
        [shopId, updateIds, logIds],
      );
      return rows.length > 0;
    },

    async undoMark(jobId) {
      const rows = await db.query<{ log_max: number; confirmed_at: string | null }>(
        `SELECT (SELECT coalesce(max(id), 0) FROM change_log) AS log_max,
                (SELECT confirmed_at FROM job WHERE id = $1 AND shop_id = $2) AS confirmed_at`,
        [jobId, shopId],
      );
      return rows[0] as { log_max: number; confirmed_at: string | null };
    },

    async maxUpdateId(jobId) {
      const rows = await db.query<{ n: number | null }>(
        `SELECT max(u.id) AS n FROM job_update u JOIN job j ON j.id = u.job_id WHERE u.job_id = $1 AND j.shop_id = $2`,
        [jobId, shopId],
      );
      return rows[0]?.n ?? 0;
    },

    async pendingJobsOf(by, id) {
      return db.query<{ id: number; due: number }>(
        `SELECT id, GREATEST(total - paid, 0) AS due FROM job
          WHERE shop_id = $1 AND ${by === "machine" ? "machine_id" : "customer_id"} = $2 AND deleted_at IS NULL
            AND payment IS DISTINCT FROM 'received' AND total > paid
          ORDER BY id`,
        [shopId, id],
      );
    },

    async typicalTotal(jobId) {
      const rows = await db.query<{ total: number; usual: number | null; n: number }>(
        `SELECT j.total,
                (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY o.total) FROM job o
                  WHERE o.shop_id = j.shop_id AND o.id <> j.id AND o.deleted_at IS NULL AND o.total > 0
                    AND o.work_type IS NOT DISTINCT FROM j.work_type) AS usual,
                (SELECT count(*) FROM job o
                  WHERE o.shop_id = j.shop_id AND o.id <> j.id AND o.deleted_at IS NULL AND o.total > 0
                    AND o.work_type IS NOT DISTINCT FROM j.work_type) AS n
           FROM job j WHERE j.id = $1 AND j.shop_id = $2 AND j.work_type IS NOT NULL AND j.work_type <> 'other'`,
        [jobId, shopId],
      );
      const r = rows[0];
      return r && r.usual !== null && Number(r.n) >= 5 && r.total > 0
        ? { total: Number(r.total), usual: Math.round(Number(r.usual)) }
        : null;
    },

    async recentPayment(by, id, amount, since) {
      const rows = await db.query(
        `SELECT 1 FROM job_update u JOIN job j ON j.id = u.job_id
          WHERE j.shop_id = $1 AND ${by === "job" ? "u.job_id" : "j.customer_id"} = $2 AND u.amount_kind = 'payment' AND u.amount = $3
            AND u.deleted_at IS NULL AND u.created_at > $4 LIMIT 1`,
        [shopId, id, amount, since],
      );
      return rows.length > 0;
    },

    async todayJobOf(customerId) {
      const from = istDayStartUtc(today()).toISOString();
      const rows = await db.query<{ id: number; confirmed: boolean }>(
        `SELECT id, (confirmed_at IS NOT NULL) AS confirmed FROM job
          WHERE shop_id = $1 AND customer_id = $2 AND deleted_at IS NULL
            AND (created_at >= $3 OR completed_at >= $3)
          ORDER BY id DESC LIMIT 1`,
        [shopId, customerId, from],
      );
      return rows[0] ?? null;
    },

    async newestJobOf(ref, which) {
      const id = Number(ref.slice(1));
      if (!Number.isInteger(id) || (ref[0] !== "v" && ref[0] !== "c")) return null;
      const column = ref[0] === "v" ? "machine_id" : "customer_id";
      const rows = await db.query<{ id: number }>(
        `SELECT id FROM job
          WHERE shop_id = $1 AND ${column} = $2 AND deleted_at IS NULL
            AND ${which === "completed" ? "status = 'completed'" : which === "any" ? "TRUE" : "payment IS DISTINCT FROM 'received'"}
          ORDER BY id DESC LIMIT 1`,
        [shopId, id],
      );
      return rows[0]?.id ?? null;
    },

    async byTechnician() {
      const rows = await db.query<Omit<ByTechnician, "current_job" | "idle_since">>(
        `SELECT u.id, u.name, coalesce(u.name_spoken, u.name) AS name_hi, count(j.id)::integer AS open,
                (SELECT count(*)::integer FROM job d WHERE d.assigned_to = u.id AND d.shop_id = u.shop_id
                    AND d.deleted_at IS NULL AND d.status = 'completed'
                    AND (d.completed_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date) AS done_today
           FROM "user" u
           LEFT JOIN job j ON j.assigned_to = u.id AND j.shop_id = u.shop_id AND j.deleted_at IS NULL
                          AND j.status <> 'completed'
          WHERE u.shop_id = $1 AND (u.role = 'technician' OR j.id IS NOT NULL)
          GROUP BY u.id ORDER BY open DESC, u.id`,
        [shopId, today()],
      );
      // The job in progress (the newest started one) and, for the free, the last finish of today: two more reads.
      const cur = await db.query<NonNullable<ByTechnician["current_job"]> & { user_id: number }>(
        `SELECT DISTINCT ON (j.assigned_to) j.assigned_to AS user_id, j.id AS job_id, j.number,
                c.name AS customer, coalesce(c.name_spoken, c.name) AS customer_hi,
                m.label AS vehicle, coalesce(m.label_spoken, m.label) AS vehicle_hi, st.at AS since
           FROM job j
           LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
           LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
           LEFT JOIN LATERAL (SELECT max(u.created_at) AS at FROM job_update u
                               WHERE u.job_id = j.id AND u.deleted_at IS NULL AND u.status = 'in_progress') st ON true
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND j.status = 'in_progress' AND j.assigned_to IS NOT NULL
          ORDER BY j.assigned_to, st.at DESC NULLS LAST, j.id DESC`,
        [shopId],
      );
      const idle = await db.query<{ user_id: number; at: string }>(
        `SELECT assigned_to AS user_id, max(completed_at) AS at FROM job
          WHERE shop_id = $1 AND deleted_at IS NULL AND status = 'completed' AND assigned_to IS NOT NULL
            AND (completed_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date
          GROUP BY assigned_to`,
        [shopId, today()],
      );
      return rows.map((r) => {
        const c = cur.find((x) => x.user_id === r.id);
        return {
          ...r,
          current_job: c
            ? {
                job_id: c.job_id,
                number: c.number,
                customer: c.customer,
                customer_hi: c.customer_hi,
                vehicle: c.vehicle,
                vehicle_hi: c.vehicle_hi,
                since: c.since,
              }
            : null,
          idle_since: c ? null : (idle.find((x) => x.user_id === r.id)?.at ?? null),
        };
      });
    },

    async dayFeed() {
      type Who = {
        number: number;
        job_id: number;
        customer: string | null;
        customer_hi: string | null;
        vehicle: string | null;
        vehicle_hi: string | null;
      };
      const JOB_JOINS = `LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
           LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id`;
      const WHO = `j.id AS job_id, j.number, c.name AS customer, coalesce(c.name_spoken, c.name) AS customer_hi,
                m.label AS vehicle, coalesce(m.label_spoken, m.label) AS vehicle_hi`;
      const ups = await db.query<
        Who & {
          id: number;
          author: string;
          author_hi: string;
          at: string;
          transcript: string;
          diagnosis: string | null;
          work_done: string | null;
          needs: string | null;
          t: Pairs | null;
          amount: number | null;
          amount_kind: string | null;
          payment: string | null;
          decision: "pending" | "approved" | "sent_back" | null;
          reason: string | null;
          decided_at: string | null;
          decided_by: string | null;
          decided_by_hi: string | null;
        }
      >(
        `SELECT u.id, ${WHO}, w.name AS author, coalesce(w.name_spoken, w.name) AS author_hi, u.created_at AS at,
                u.transcript, u.diagnosis, u.work_done, u.needs, u.translations AS t, u.amount, u.amount_kind,
                u.payment, ${DECISION_SQL} AS decision, u.reason, u.decided_at, dd.name AS decided_by,
                coalesce(dd.name_spoken, dd.name) AS decided_by_hi
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
           JOIN "user" w ON w.id = u.user_id ${JOB_JOINS}
           LEFT JOIN "user" dd ON dd.id = u.decided_by
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND u.deleted_at IS NULL
            AND ((u.created_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date
                 OR (u.decided_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date)`,
        [shopId, today()],
      );
      const jobs = await db.query<
        Who & {
          created_at: string;
          completed_at: string | null;
          confirmed_at: string | null;
          status: JobStatus;
          complaint: string | null;
          complaint_t: Pair | null;
          maker: string | null;
          maker_hi: string | null;
          doer: string | null;
          doer_hi: string | null;
          oker: string | null;
          oker_hi: string | null;
        }
      >(
        `SELECT ${WHO}, j.created_at, j.completed_at, j.confirmed_at, j.status, j.complaint, j.complaint_t,
                mk.name AS maker, coalesce(mk.name_spoken, mk.name) AS maker_hi,
                coalesce(a.name, cuu.name) AS doer, coalesce(a.name_spoken, a.name, cuu.name_spoken, cuu.name) AS doer_hi,
                ok.name AS oker, coalesce(ok.name_spoken, ok.name) AS oker_hi
           FROM job j ${JOB_JOINS}
           LEFT JOIN "user" mk ON mk.id = j.created_by
           LEFT JOIN "user" a ON a.id = j.assigned_to
           LEFT JOIN "user" ok ON ok.id = j.confirmed_by
           LEFT JOIN LATERAL (SELECT w.name, w.name_spoken FROM job_update u JOIN "user" w ON w.id = u.user_id
                               WHERE u.job_id = j.id AND u.deleted_at IS NULL AND u.status = 'completed'
                               ORDER BY u.id DESC LIMIT 1) cuu ON true
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL
            AND ((j.created_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date
                 OR (j.completed_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date
                 OR (j.confirmed_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date)`,
        [shopId, today()],
      );
      const day = today();
      const isToday = (at: string | null) => at !== null && istDay(new Date(at)) === day;
      const who = (r: Who) => ({
        job_id: r.job_id,
        number: r.number,
        customer: r.customer,
        customer_hi: r.customer_hi,
        vehicle: r.vehicle,
        vehicle_hi: r.vehicle_hi,
      });
      const feed: DayFeedItem[] = [];
      for (const u of ups) {
        const base = { ...who(u), by: u.author, by_hi: u.author_hi, decision: null, reason: null };
        if (isToday(u.at)) {
          const kind: DayFeedItem["kind"] =
            u.amount_kind === "payment" && u.payment === "received" && u.amount !== null
              ? "payment"
              : u.amount_kind === "cost" && u.amount !== null
                ? "cost"
                : u.amount_kind === "charged" || u.amount_kind === "total"
                  ? "bill"
                  : u.decision !== null && u.needs !== null
                    ? "request"
                    : "work";
          feed.push({
            ...base,
            key: `u${u.id}`,
            kind,
            at: u.at,
            text:
              whatLine({
                diagnosis: u.diagnosis,
                work_done: u.work_done,
                needs: u.needs,
                translations: u.t ?? {},
              }) ?? lineOf(u.transcript, u.t?.transcript),
            amount: ["payment", "cost", "bill", "request"].includes(kind) ? u.amount : null,
            ...(kind === "request" && { decision: u.decision, reason: u.reason }),
          });
        }
        if (u.decided_at !== null && isToday(u.decided_at) && u.decided_by !== null)
          feed.push({
            ...base,
            key: `u${u.id}:decision`,
            kind: "decision",
            at: u.decided_at,
            by: u.decided_by,
            by_hi: u.decided_by_hi,
            text: lineOf(u.needs, u.t?.needs),
            amount: u.amount,
            decision: u.decision,
            reason: u.reason,
          });
      }
      for (const j of jobs) {
        const base = { ...who(j), text: null, amount: null, decision: null, reason: null };
        if (isToday(j.created_at))
          feed.push({
            ...base,
            key: `j${j.job_id}:new`,
            kind: "job_new",
            at: j.created_at,
            by: j.maker,
            by_hi: j.maker_hi,
            text: lineOf(j.complaint, j.complaint_t),
          });
        if (j.status === "completed" && j.completed_at !== null && isToday(j.completed_at))
          feed.push({
            ...base,
            key: `j${j.job_id}:done`,
            kind: "done",
            at: j.completed_at,
            by: j.doer,
            by_hi: j.doer_hi,
          });
        if (j.confirmed_at !== null && isToday(j.confirmed_at))
          feed.push({
            ...base,
            key: `j${j.job_id}:ok`,
            kind: "confirmed",
            at: j.confirmed_at,
            by: j.oker,
            by_hi: j.oker_hi,
          });
      }
      return feed.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.key < b.key ? -1 : 1));
    },

    async techJobs(userId, weekFrom) {
      const rows = await db.query<{
        id: number;
        complaint: string | null;
        complaint_t: Pair | null;
        started_at: string | null;
        minutes: number | null;
        lu_at: string | null;
        lu_work: string | null;
        lu_diagnosis: string | null;
        lu_needs: string | null;
        lu_t: Pairs | null;
        said_today: boolean;
      }>(
        `SELECT j.id, j.complaint, j.complaint_t, st.at AS started_at, mi.minutes,
                lu.created_at AS lu_at, lu.work_done AS lu_work, lu.diagnosis AS lu_diagnosis, lu.needs AS lu_needs,
                lu.translations AS lu_t,
                EXISTS (SELECT 1 FROM job_update x WHERE x.job_id = j.id AND x.user_id = $2 AND x.deleted_at IS NULL
                           AND (x.work_done IS NOT NULL OR x.diagnosis IS NOT NULL)
                           AND (x.created_at AT TIME ZONE 'Asia/Kolkata')::date = $3::date) AS said_today
           FROM job j
           LEFT JOIN LATERAL (SELECT max(u.created_at) AS at FROM job_update u
                               WHERE u.job_id = j.id AND u.deleted_at IS NULL AND u.status = 'in_progress') st ON true
           LEFT JOIN LATERAL (SELECT sum(i.minutes)::int AS minutes FROM job_item i
                               JOIN job_update iu ON iu.id = i.update_id
                              WHERE i.job_id = j.id AND i.deleted_at IS NULL AND iu.deleted_at IS NULL
                                AND i.kind = 'charge') mi ON true
           LEFT JOIN LATERAL (SELECT u.created_at, u.work_done, u.diagnosis, u.needs, u.translations
                                FROM job_update u
                               WHERE u.job_id = j.id AND u.deleted_at IS NULL
                                 AND (u.work_done IS NOT NULL OR u.diagnosis IS NOT NULL OR u.needs IS NOT NULL)
                               ORDER BY u.id DESC LIMIT 1) lu ON true
          WHERE j.shop_id = $1 AND j.assigned_to = $2 AND j.deleted_at IS NULL
            AND (j.status <> 'completed' OR (j.completed_at AT TIME ZONE 'Asia/Kolkata')::date >= $4::date)`,
        [shopId, userId, today(), weekFrom],
      );
      return rows.map((r) => ({
        id: r.id,
        complaint: lineOf(r.complaint, r.complaint_t),
        started_at: r.started_at,
        minutes: r.minutes,
        last_update:
          r.lu_at === null
            ? null
            : {
                at: r.lu_at,
                text: whatLine({
                  diagnosis: r.lu_diagnosis,
                  work_done: r.lu_work,
                  needs: r.lu_needs,
                  translations: r.lu_t ?? {},
                }),
              },
        said_today: r.said_today,
      }));
    },

    async requestsBy(userId) {
      const rows = await db.query<
        Omit<RequestRow, "text"> & { needs: string | null; t: Pairs | null }
      >(
        `SELECT u.id AS update_id, j.id AS job_id, j.number, c.name AS customer,
                coalesce(c.name_spoken, c.name) AS customer_hi, m.label AS vehicle,
                coalesce(m.label_spoken, m.label) AS vehicle_hi, u.created_at AS at, u.needs, u.translations AS t,
                ${DECISION_SQL} AS decision, u.reason, u.decided_at, dd.name AS decided_by,
                coalesce(dd.name_spoken, dd.name) AS decided_by_hi
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
           LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
           LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
           LEFT JOIN "user" dd ON dd.id = u.decided_by
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND u.user_id = $2 AND ${DECISION_SQL} IS NOT NULL
          ORDER BY u.id DESC LIMIT 50`,
        [shopId, userId],
      );
      return rows.map(({ needs, t, ...r }) => ({ ...r, text: lineOf(needs, t?.needs) }));
    },

    async todayCounts() {
      const r = await db.query<{ new_jobs: number; updates: number; completed: number }>(
        `SELECT (SELECT count(*)::integer FROM job WHERE shop_id = $1 AND deleted_at IS NULL
                    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date) AS new_jobs,
                (SELECT count(*)::integer FROM job_update u JOIN job j ON j.id = u.job_id
                  WHERE j.shop_id = $1 AND u.deleted_at IS NULL AND u.amount_kind IS DISTINCT FROM 'payment'
                    AND (u.created_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date) AS updates,
                (SELECT count(*)::integer FROM job WHERE shop_id = $1 AND deleted_at IS NULL
                    AND status = 'completed'
                    AND (completed_at AT TIME ZONE 'Asia/Kolkata')::date = $2::date) AS completed`,
        [shopId, today()],
      );
      return r[0] as { new_jobs: number; updates: number; completed: number };
    },

    async costRequests() {
      const rows = await db.query<{
        update_id: number;
        job_id: number;
        author: string;
        author_hi: string;
        at: string;
        amount: number | null;
        needs: string | null;
        t: Pairs | null;
      }>(
        `SELECT u.id AS update_id, u.job_id, a.name AS author, coalesce(a.name_spoken, a.name) AS author_hi,
                u.created_at AS at, u.amount, u.needs, u.translations AS t
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
           JOIN "user" a ON a.id = u.user_id
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND ${DECISION_SQL} = 'pending'
          ORDER BY u.id`,
        [shopId],
      );
      return rows.map((r) => ({
        update_id: r.update_id,
        job_id: r.job_id,
        author: r.author,
        author_hi: r.author_hi,
        at: r.at,
        amount: r.amount,
        text: lineOf(r.needs, r.t?.needs),
      }));
    },

    async costRequest(updateId) {
      const rows = await db.query<{
        id: number;
        job_id: number;
        decision: "pending" | "approved" | "sent_back" | null;
      }>(
        `SELECT u.id, u.job_id, ${DECISION_SQL} AS decision
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
          WHERE u.id = $1 AND j.shop_id = $2 AND j.deleted_at IS NULL`,
        [updateId, shopId],
      );
      return rows[0] ?? null;
    },

    async liveUpdates(jobId) {
      const rows = await db.query<
        Omit<LiveUpdate, "translations"> & { translations: Pairs | null }
      >(
        `SELECT u.id, u.user_id, u.created_at, u.transcript, u.diagnosis, u.work_done, u.needs, u.amount,
                u.translations, ${DECISION_SQL} AS decision,
                (u.created_at = j.created_at AND u.user_id = j.created_by) AS made_job
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
          WHERE u.job_id = $1 AND j.shop_id = $2 AND u.deleted_at IS NULL
          ORDER BY u.id`,
        [jobId, shopId],
      );
      return rows.map((r) => ({ ...r, translations: r.translations ?? {} }));
    },

    async pendingCostRequests() {
      return db.query<{ id: number; job_id: number; amount: number | null }>(
        `SELECT u.id, u.job_id, u.amount
           FROM job_update u JOIN job j ON j.id = u.job_id JOIN shop s ON s.id = j.shop_id
          WHERE j.shop_id = $1 AND j.deleted_at IS NULL AND ${DECISION_SQL} = 'pending'
          ORDER BY u.id DESC`,
        [shopId],
      );
    },

    async decide(updateId, decision, reason, byUserId, at) {
      const rows = await db.query(
        `UPDATE job_update u SET decision = $3, reason = $4, decided_by = $5, decided_at = $6
           FROM job j JOIN shop s ON s.id = j.shop_id
          WHERE u.id = $1 AND j.id = u.job_id AND j.shop_id = $2 AND u.deleted_at IS NULL
            AND ${DECISION_SQL} = 'pending'
          RETURNING u.id`,
        [updateId, shopId, decision, reason, byUserId, at.toISOString()],
      );
      return rows.length > 0;
    },

    async historyJobs(target) {
      const [column, id] =
        "machineId" in target
          ? ["machine_id", target.machineId]
          : ["customer_id", target.customerId];
      const jobs = await db.query<Omit<HistoryJob, "updates">>(
        `SELECT id, number, status, complaint, complaint_t, created_at FROM job
          WHERE shop_id = $1 AND ${column} = $2 AND deleted_at IS NULL ORDER BY id`,
        [shopId, id],
      );
      if (jobs.length === 0) return [];
      // Every job's live updates in one statement, grouped here.
      const updates = await db.query<HistoryJob["updates"][number] & { job_id: number }>(
        `SELECT u.job_id, u.id, w.name AS author, coalesce(w.name_spoken, w.name) AS author_hi, u.created_at AS at,
                u.transcript, u.diagnosis, u.work_done, u.needs, u.amount, u.amount_kind, u.payment, u.status,
                u.translations
           FROM job_update u JOIN "user" w ON w.id = u.user_id
          WHERE u.job_id = ANY($1::int[]) AND u.deleted_at IS NULL ORDER BY u.id`,
        [jobs.map((j) => j.id)],
      );
      return jobs.map((j) => ({
        ...j,
        updates: updates.filter((x) => x.job_id === j.id).map(({ job_id: _job, ...x }) => x),
      }));
    },
  };
}
