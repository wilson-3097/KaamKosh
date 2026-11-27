// The shop-scoped accessor (design section 7). Every query about jobs, customers and updates goes through here
// and carries the shop id, so an id from another shop behaves exactly like an id that does not exist.
// Handlers build one from `request.auth.shopId`; to run several methods in one transaction, build it
// on the `Db` that `db.tx` hands out.
import type { JobDetail, JobSummary, TimelineItem } from "@kaamkosh/shared/types";
import type { Db } from "./db.ts";
import { istDay } from "./time.ts";

export type ShopInfo = { id: number; name: string; kind: "solo" | "team" };

export type ShopDb = {
  shop(): Promise<ShopInfo>;
  listJobs(): Promise<JobSummary[]>;
  /** null for an unknown id and for another shop's id alike; a deleted job is also null. */
  getJob(id: number): Promise<JobDetail | null>;
  // later tasks add methods here; none of them takes a shop id
};

type SummaryRow = {
  id: number;
  number: number;
  customer: string | null;
  vehicle: string | null;
  plate_last4: string | null;
  status: JobSummary["status"];
  total: number;
  payment: JobSummary["payment"];
  due: string | null;
  is_repeat: boolean;
  assignee: string | null;
  overdue: boolean;
  confirmed: boolean;
  completed_at: string | null;
};

const SUMMARY_SQL = `
  SELECT j.id, j.number, c.name AS customer, m.label AS vehicle, m.plate_last4, j.status, j.total, j.payment,
         j.due_date AS due, j.is_repeat, a.name AS assignee,
         (j.due_date IS NOT NULL AND j.due_date < $2::date AND j.status <> 'completed') AS overdue,
         (j.confirmed_at IS NOT NULL) AS confirmed, j.completed_at,
         j.complaint
    FROM job j
    LEFT JOIN customer c ON c.id = j.customer_id AND c.shop_id = j.shop_id
    LEFT JOIN machine m ON m.id = j.machine_id AND m.shop_id = j.shop_id
    LEFT JOIN "user" a ON a.id = j.assigned_to`;

function toSummary(r: SummaryRow & { complaint?: string | null }): JobSummary {
  return {
    id: r.id,
    number: r.number,
    customer: r.customer,
    vehicle: r.vehicle,
    plate_last4: r.plate_last4,
    status: r.status,
    total: r.total,
    payment: r.payment,
    due: r.due,
    is_repeat: r.is_repeat,
    assignee: r.assignee,
    overdue: r.overdue,
    confirmed: r.confirmed,
    completed_at: r.completed_at,
  };
}

export function shopDb(db: Db, shopId: number, now: () => Date): ShopDb {
  const today = () => istDay(now());

  async function shop(): Promise<ShopInfo> {
    const rows = await db.query<ShopInfo>("SELECT id, name, kind FROM shop WHERE id = $1", [
      shopId,
    ]);
    const row = rows[0];
    if (!row) throw new Error(`shop ${shopId} does not exist`);
    return row;
  }

  return {
    shop,

    async listJobs() {
      const kind = (await shop()).kind;
      // Team: not-completed first, then completed, each by latest activity, newest first.
      // Solo: newest first. Latest activity is the newest live update, or the job's creation.
      const order =
        kind === "team"
          ? `(j.status = 'completed'),
             coalesce((SELECT max(u.created_at) FROM job_update u WHERE u.job_id = j.id AND u.deleted_at IS NULL), j.created_at) DESC,
             j.id DESC`
          : "j.created_at DESC, j.id DESC";
      const rows = await db.query<SummaryRow>(
        `${SUMMARY_SQL} WHERE j.shop_id = $1 AND j.deleted_at IS NULL ORDER BY ${order}`,
        [shopId, today()],
      );
      return rows.map(toSummary);
    },

    async getJob(id) {
      const rows = await db.query<SummaryRow & { complaint: string | null }>(
        `${SUMMARY_SQL} WHERE j.shop_id = $1 AND j.id = $3 AND j.deleted_at IS NULL`,
        [shopId, today(), id],
      );
      const row = rows[0];
      if (!row) return null;
      const timeline = await db.query<TimelineItem>(
        `SELECT u.id, w.name AS author, u.created_at AS at, u.transcript, u.diagnosis, u.work_done, u.needs,
                u.amount, u.amount_kind, u.payment, u.status, d.name AS deleted_by, u.deleted_at
           FROM job_update u JOIN "user" w ON w.id = u.user_id LEFT JOIN "user" d ON d.id = u.deleted_by
          WHERE u.job_id = $1 ORDER BY u.id DESC`,
        [row.id],
      );
      return { job: { ...toSummary(row), complaint: row.complaint }, timeline };
    },
  };
}
