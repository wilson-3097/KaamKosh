// The starter set of an account made from the login screen (a new number), so its first look is not an empty app.
// Static: the same three customers and four jobs for every new number, dated from the moment the account is made.
// Inserted once, in the transaction that makes the account (so two first logins at once make one set); after that
// they are the person's own data. Everything is named "Sample ..." and removes with the normal remove flow. Seeded
// demo, video and judge logins already have accounts and never reach this.
import type { Db } from "./db.ts";
import { recomputeJob } from "./recompute.ts";
import { iso } from "./time.ts";

export const STARTER_NAME = "Rohit Yadav";
export const STARTER_TRADE = "electrician";

const HOUR = 3_600_000;
// [customer, work, charged, paid, cost, hours ago]. 800 paid in full; 2500 part paid (1500 owed); 1800 with parts
// costing 600 (profit 1200); 350 done today.
const JOBS: [string, string, number, number, number, number][] = [
  ["Sample - Sharma ji", "fan repair", 800, 800, 0, 6 * 24],
  ["Sample - Verma ji", "house wiring", 2500, 1000, 0, 4 * 24],
  ["Sample - Gupta ji", "MCB and switch board", 1800, 1800, 600, 2 * 24],
  ["Sample - Sharma ji", "tubelight", 350, 350, 0, 3],
];

/** Inserts the starter customers and jobs for a solo user, inside the caller's transaction. */
export async function insertStarterData(
  q: Db,
  now: Date,
  shopId: number,
  userId: number,
): Promise<void> {
  const customers = new Map<string, number>();
  for (const [name] of JOBS) {
    if (customers.has(name)) continue;
    const row = await q.query<{ id: number }>(
      "INSERT INTO customer (shop_id, name) VALUES ($1, $2) RETURNING id",
      [shopId, name],
    );
    customers.set(name, row[0]?.id as number);
  }
  let number = 0;
  for (const [name, work, charged, paid, cost, hoursAgo] of JOBS) {
    number++;
    const done = now.getTime() - hoursAgo * HOUR;
    const job = (
      await q.query<{ id: number }>(
        `INSERT INTO job (shop_id, number, customer_id, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [shopId, number, customers.get(name), userId, iso(new Date(done - HOUR))],
      )
    )[0]?.id as number;
    type Up = [string, number, string, string | null, string | null, string | null, number];
    const ups: Up[] = [];
    if (cost > 0)
      ups.push([`parts ${cost} rupees`, cost, "cost", null, null, null, done - HOUR / 2]);
    const settled = paid >= charged;
    ups.push([
      `${work}, ${charged} rupees`,
      charged,
      "charged",
      settled ? "received" : "pending",
      "completed",
      work,
      done,
    ]);
    if (paid > 0 && !settled)
      ups.push([`${paid} rupees received`, paid, "payment", "received", null, null, done + 1000]);
    for (const [transcript, amount, kind, payment, status, workDone, at] of ups)
      await q.query(
        `INSERT INTO job_update (job_id, user_id, transcript, work_done, amount, amount_kind, payment, status, source, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'starter', $9)`,
        [job, userId, transcript, workDone, amount, kind, payment, status, iso(new Date(at))],
      );
    await recomputeJob(q, job);
  }
}
