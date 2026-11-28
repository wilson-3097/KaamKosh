import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { clearAll, connectTest, type Db } from "./db.ts";
import { deriveJob, type LiveUpdate, recomputeJob } from "./recompute.ts";

type Spec = {
  amount?: number;
  kind?: LiveUpdate["amount_kind"];
  payment?: LiveUpdate["payment"];
  status?: LiveUpdate["status"];
};
const T = (n: number) => `2026-11-2${n}T06:30:00.000Z`;
function ups(...specs: Spec[]): LiveUpdate[] {
  return specs.map((s, i) => ({
    id: i + 1,
    amount: s.amount ?? null,
    amount_kind: s.kind ?? null,
    payment: s.payment ?? null,
    status: s.status ?? null,
    created_at: T(i + 1),
  }));
}

const cases: {
  name: string;
  updates: Spec[];
  status: string;
  total: number;
  payment: string | null;
}[] = [
  { name: "none", updates: [], status: "new", total: 0, payment: null },
  { name: "text only", updates: [{}], status: "in_progress", total: 0, payment: null },
  {
    name: "an estimate",
    updates: [{ amount: 1500, kind: "estimate" }],
    status: "in_progress",
    total: 0,
    payment: null,
  },
  {
    name: "estimate then charged and completed",
    updates: [
      { amount: 1500, kind: "estimate" },
      { amount: 1500, kind: "charged", status: "completed" },
    ],
    status: "completed",
    total: 1500,
    payment: null,
  },
  {
    name: "the same, then a payment received",
    updates: [
      { amount: 1500, kind: "estimate" },
      { amount: 1500, kind: "charged", status: "completed" },
      { amount: 1500, kind: "payment", payment: "received" },
    ],
    status: "completed",
    total: 1500,
    payment: "received",
  },
  {
    name: "payment first, then charged (the money case)",
    updates: [
      { amount: 1500, kind: "payment", payment: "received" },
      { amount: 1500, kind: "charged", status: "completed" },
    ],
    status: "completed",
    total: 1500,
    payment: "received",
  },
  {
    name: "a payment alone",
    updates: [{ amount: 1500, kind: "payment", payment: "received" }],
    status: "in_progress",
    total: 1500,
    payment: "received",
  },
  {
    name: "two charged amounts add",
    updates: [
      { amount: 500, kind: "charged" },
      { amount: 300, kind: "charged" },
    ],
    status: "in_progress",
    total: 800,
    payment: null,
  },
  {
    name: "a cost beside a priced update",
    updates: [
      { amount: 450, kind: "charged", payment: "received" },
      { amount: 180, kind: "cost" },
    ],
    status: "in_progress",
    total: 450,
    payment: "received",
  },
  {
    name: "a cost alone",
    updates: [{ amount: 180, kind: "cost" }],
    status: "in_progress",
    total: 0,
    payment: null,
  },
  {
    name: "charged, total, charged",
    updates: [
      { amount: 500, kind: "charged" },
      { amount: 2000, kind: "total" },
      { amount: 300, kind: "charged" },
    ],
    status: "in_progress",
    total: 2300,
    payment: null,
  },
  {
    name: "the newest total wins",
    updates: [
      { amount: 2000, kind: "total" },
      { amount: 2500, kind: "total" },
    ],
    status: "in_progress",
    total: 2500,
    payment: null,
  },
  {
    name: "pending, received, then text only",
    updates: [{ payment: "pending" }, { payment: "received" }, {}],
    status: "in_progress",
    total: 0,
    payment: "received",
  },
];

for (const c of cases) {
  test(`deriveJob: ${c.name}`, () => {
    const d = deriveJob(ups(...c.updates));
    assert.equal(d.status, c.status);
    assert.equal(d.total, c.total);
    assert.equal(d.payment, c.payment);
  });
}

test("deriveJob: with no bill, money owed then part paid keeps what is still owed, and two payments add up", () => {
  const owed = deriveJob(
    ups(
      { amount: 1500, kind: "payment", payment: "pending" },
      { amount: 500, kind: "payment", payment: "received" },
    ),
  );
  assert.deepEqual([owed.total, owed.paid, owed.payment], [1500, 500, "partial"]);
  const two = deriveJob(
    ups(
      { amount: 500, kind: "payment", payment: "received" },
      { amount: 300, kind: "payment", payment: "received" },
    ),
  );
  assert.deepEqual([two.total, two.paid], [800, 800]);
});

test("deriveJob: completed, then back to in progress, has no completed time", () => {
  const d = deriveJob(ups({ status: "completed" }, { status: "in_progress" }));
  assert.equal(d.status, "in_progress");
  assert.equal(d.completed_at, null);
});

test("deriveJob: a later text-only update keeps the time the job was completed", () => {
  const d = deriveJob(ups({ status: "completed" }, {}));
  assert.equal(d.status, "completed");
  assert.equal(d.completed_at, T(1));
});

test("deriveJob: completed again after a step back takes the new time", () => {
  const d = deriveJob(
    ups({ status: "completed" }, { status: "in_progress" }, { status: "completed" }),
  );
  assert.equal(d.completed_at, T(3));
});

test("deriveJob: two completed updates in a row keep the first time", () => {
  const d = deriveJob(ups({ status: "completed" }, { status: "completed" }));
  assert.equal(d.completed_at, T(1));
});

let db: Db;
before(async () => {
  db = await connectTest();
});
after(() => db.close());
beforeEach(() => clearAll(db));

async function world(): Promise<{ jobId: number; userId: number }> {
  await db.query("INSERT INTO shop (name, kind) VALUES ('S', 'team')");
  await db.query(`INSERT INTO "user" (shop_id, name, role) VALUES (1, 'U', 'manager')`);
  await db.query("INSERT INTO job (shop_id, number) VALUES (1, 1)");
  return { jobId: 1, userId: 1 };
}
async function addUpdate(
  jobId: number,
  userId: number,
  cols: string,
  vals: unknown[],
): Promise<void> {
  const marks = vals.map((_, i) => `$${i + 3}`).join(", ");
  await db.query(
    `INSERT INTO job_update (job_id, user_id, transcript, ${cols}) VALUES ($1, $2, 't', ${marks})`,
    [jobId, userId, ...vals],
  );
}
async function jobRow(): Promise<{
  status: string;
  total: number;
  confirmed_by: number | null;
  confirmed_at: string | null;
}> {
  const r = await db.query<{
    status: string;
    total: number;
    confirmed_by: number | null;
    confirmed_at: string | null;
  }>("SELECT status, total, confirmed_by, confirmed_at FROM job WHERE id = 1");
  return r[0] as never;
}

test("recomputeJob ignores a removed update", async () => {
  const { jobId, userId } = await world();
  await addUpdate(jobId, userId, "amount, amount_kind", [800, "charged"]);
  await recomputeJob(db, jobId);
  assert.equal((await jobRow()).total, 800);
  await db.query("UPDATE job_update SET deleted_at = now(), deleted_by = 1");
  await recomputeJob(db, jobId);
  const row = await jobRow();
  assert.equal(row.total, 0);
  assert.equal(row.status, "new");
});

test("recomputeJob clears the OK when the job is no longer completed, and keeps it when it is", async () => {
  const { jobId, userId } = await world();
  await addUpdate(jobId, userId, "status", ["completed"]);
  await db.query("UPDATE job SET confirmed_by = 1, confirmed_at = now() WHERE id = 1");
  await recomputeJob(db, jobId);
  assert.equal((await jobRow()).confirmed_by, 1);
  await addUpdate(jobId, userId, "status", ["in_progress"]);
  await recomputeJob(db, jobId);
  const row = await jobRow();
  assert.equal(row.status, "in_progress");
  assert.equal(row.confirmed_by, null);
  assert.equal(row.confirmed_at, null);
});

test("recomputeJob twice changes nothing the second time", async () => {
  const { jobId, userId } = await world();
  await addUpdate(jobId, userId, "amount, amount_kind, status", [1500, "charged", "completed"]);
  await recomputeJob(db, jobId);
  const first = await db.query("SELECT * FROM job WHERE id = 1");
  await recomputeJob(db, jobId);
  assert.deepEqual(await db.query("SELECT * FROM job WHERE id = 1"), first);
});
