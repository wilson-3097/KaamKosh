import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import { connect, connectTest, type Db, isEmpty } from "./db.ts";

let db: Db;
before(async () => {
  db = await connectTest();
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.query(
    'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message RESTART IDENTITY CASCADE',
  );
});

async function shop(name = "S"): Promise<number> {
  const r = await db.query<{ id: number }>(
    "INSERT INTO shop (name, kind) VALUES ($1, 'team') RETURNING id",
    [name],
  );
  return r[0]?.id ?? 0;
}
async function user(shopId: number, phone: string | null = null): Promise<number> {
  const r = await db.query<{ id: number }>(
    `INSERT INTO "user" (shop_id, name, phone, role) VALUES ($1, 'U', $2, 'manager') RETURNING id`,
    [shopId, phone],
  );
  return r[0]?.id ?? 0;
}
async function job(shopId: number, number: number, status = "new"): Promise<void> {
  await db.query("INSERT INTO job (shop_id, number, status) VALUES ($1, $2, $3)", [
    shopId,
    number,
    status,
  ]);
}

test("the schema makes exactly the twelve tables", async () => {
  const rows = await db.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  );
  assert.deepEqual(
    rows.map((r) => r.tablename),
    [
      "change_log",
      "chat_message",
      "customer",
      "job",
      "job_update",
      "machine",
      "request_log",
      "session",
      "shop",
      "signup_pending",
      "usage",
      "user",
    ],
  );
});

test("every table has row-level security on", async () => {
  const rows = await db.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity",
  );
  assert.deepEqual(rows, []);
});

test("applying the schema again keeps the data", async () => {
  await shop("Keep");
  const sql = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  for (const stmt of sql.split(";\n")) if (stmt.trim()) await db.query(stmt);
  const rows = await db.query<{ name: string }>("SELECT name FROM shop");
  assert.deepEqual(rows, [{ name: "Keep" }]);
});

test("a job with an unknown shop is refused", async () => {
  await assert.rejects(job(999, 1));
});

test("job numbers are unique per shop, not across shops", async () => {
  const a = await shop("A");
  const b = await shop("B");
  await job(a, 1);
  await assert.rejects(job(a, 1));
  await job(b, 1);
});

test("a phone is unique, a missing phone is not", async () => {
  const s = await shop();
  await user(s, "9000000001");
  await assert.rejects(user(s, "9000000001"));
  await user(s, null);
  await user(s, null);
});

test("closed sets and money are checked", async () => {
  const s = await shop();
  const u = await user(s);
  await assert.rejects(job(s, 1, "done"));
  await job(s, 2);
  const j = (await db.query<{ id: number }>("SELECT id FROM job"))[0]?.id ?? 0;
  const ins = (amount: string) =>
    db.query(
      "INSERT INTO job_update (job_id, user_id, transcript, amount) VALUES ($1, $2, 't', $3)",
      [j, u, amount],
    );
  await assert.rejects(ins("0"));
  await assert.rejects(ins("1.5"));
  await ins("1500");
});

test("a sum is a number, a date is plain text, a time ends in Z", async () => {
  const s = await shop();
  await db.query(
    "INSERT INTO job (shop_id, number, total, due_date) VALUES ($1, 1, 400, '2026-11-29'), ($1, 2, 500, NULL)",
    [s],
  );
  const sum = await db.query<{ t: unknown }>("SELECT sum(total) AS t FROM job");
  assert.equal(sum[0]?.t, 900);
  const due = await db.query<{ due_date: unknown; created_at: unknown }>(
    "SELECT due_date, created_at FROM job WHERE number = 1",
  );
  assert.equal(due[0]?.due_date, "2026-11-29");
  assert.match(String(due[0]?.created_at), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
});

test("isEmpty is true until a shop exists", async () => {
  assert.equal(await isEmpty(db), true);
  await shop();
  assert.equal(await isEmpty(db), false);
});

test("deleting a session removes its request_log rows", async () => {
  const s = await shop();
  const u = await user(s);
  await db.query("INSERT INTO session (id, user_id) VALUES ('tok', $1)", [u]);
  await db.query(
    "INSERT INTO request_log (session_id, client_id, user_id) VALUES ('tok', 'c1', $1)",
    [u],
  );
  await db.query("DELETE FROM session WHERE id = 'tok'");
  assert.deepEqual(await db.query("SELECT 1 FROM request_log"), []);
});

test("a transaction that throws leaves no trace", async () => {
  await assert.rejects(
    db.tx(null, async (q) => {
      await q.query("INSERT INTO shop (name, kind) VALUES ('X', 'solo')");
      throw new Error("boom");
    }),
    /boom/,
  );
  assert.equal(await isEmpty(db), true);
});

test("two transactions on one shop run one after the other", async () => {
  const s = await shop();
  const order: string[] = [];
  const gap = () => new Promise((r) => setTimeout(r, 30));
  const first = db.tx(s, async () => {
    order.push("a-start");
    await gap();
    order.push("a-end");
  });
  const second = db.tx(s, async () => {
    order.push("b-start");
    order.push("b-end");
  });
  await Promise.all([first, second]);
  assert.deepEqual(order, ["a-start", "a-end", "b-start", "b-end"]);
});

// The live test empties every table, so it only ever runs against a database on this machine.
const candidate = process.env.DATABASE_URL;
const live =
  candidate && /@(localhost|127\.0\.0\.1|db)[:/]/.test(candidate) ? candidate : undefined;
test("on a real Postgres: the same read-back and two transactions on one shop", {
  skip: !live,
}, async () => {
  const pgdb = await connect(live ?? "");
  try {
    await pgdb.query(
      'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message RESTART IDENTITY CASCADE',
    );
    await pgdb.query("INSERT INTO shop (name, kind) VALUES ('P', 'team')");
    const s = (await pgdb.query<{ id: number }>("SELECT id FROM shop"))[0]?.id ?? 0;
    await pgdb.query(
      "INSERT INTO job (shop_id, number, total, due_date) VALUES ($1, 1, 400, '2026-11-29'), ($1, 2, 500, NULL)",
      [s],
    );
    const sum = await pgdb.query<{ t: unknown }>("SELECT sum(total) AS t FROM job");
    assert.equal(sum[0]?.t, 900);
    const row = await pgdb.query<{ due_date: unknown; created_at: unknown }>(
      "SELECT due_date, created_at FROM job WHERE number = 1",
    );
    assert.equal(row[0]?.due_date, "2026-11-29");
    assert.match(String(row[0]?.created_at), /Z$/);
    const order: string[] = [];
    const gap = () => new Promise((r) => setTimeout(r, 50));
    await Promise.all([
      pgdb.tx(s, async () => {
        order.push("a-start");
        await gap();
        order.push("a-end");
      }),
      pgdb.tx(s, async () => {
        order.push("b-start");
      }),
    ]);
    assert.equal(order.indexOf("a-end") < order.indexOf("b-start"), true);
    await pgdb.query(
      'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message RESTART IDENTITY CASCADE',
    );
  } finally {
    await pgdb.close();
  }
});
