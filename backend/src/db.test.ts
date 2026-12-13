import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import pg from "pg";
import { connect, connectTest, type Db, isEmpty, poolOptions, purgeOld } from "./db.ts";

let db: Db;
before(async () => {
  db = await connectTest();
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.query(
    'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, otp_request RESTART IDENTITY CASCADE',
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

test("the schema makes exactly the twenty-one tables", async () => {
  const rows = await db.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  );
  assert.deepEqual(
    rows.map((r) => r.tablename),
    [
      "change_log",
      "chat_message",
      "community_member",
      "community_post",
      "community_rate",
      "community_reply",
      "customer",
      "held_save",
      "job",
      "job_item",
      "job_update",
      "machine",
      "otp_request",
      "request_log",
      "say_trace",
      "schema_version",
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

// The live tests empty every table, so they only ever run against a database on this machine.
const candidate = process.env.DATABASE_URL;
const live =
  candidate && /@(localhost|127\.0\.0\.1|db)[:/]/.test(candidate) ? candidate : undefined;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clear = (d: Db) =>
  d.query(
    'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, otp_request RESTART IDENTITY CASCADE',
  );
test("on a real Postgres: the same read-back and two transactions on one shop", {
  skip: !live,
}, async () => {
  const pgdb = await connect(live ?? "");
  try {
    await pgdb.query(
      'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, otp_request RESTART IDENTITY CASCADE',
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
      'TRUNCATE shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, otp_request RESTART IDENTITY CASCADE',
    );
  } finally {
    await pgdb.close();
  }
});

// S3 and D8 (28 Nov review): a database on another host is reached over TLS unless the URL says otherwise, and every
// connection keeps itself alive, so a quiet pool is not dropped by a load balancer's idle timeout.
test("a remote database is reached over TLS unless the URL says sslmode; a local or compose one is not", () => {
  const ssl = (url: string) => poolOptions(url).ssl;
  const remote = [
    "postgres://u:p@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "postgres://u:p@db.abcdefgh.supabase.co:5432/postgres",
    "postgres://u:p@mydb.abc123.ap-south-1.rds.amazonaws.com/kaamkosh",
  ];
  for (const url of remote) assert.deepEqual(ssl(url), { rejectUnauthorized: false }, url);
  const plain = [
    "postgres://kaamkosh:kaamkosh@localhost:5442/kaamkosh",
    "postgres://kaamkosh:kaamkosh@127.0.0.1:5442/kaamkosh",
    "postgres://kaamkosh:kaamkosh@[::1]:5442/kaamkosh",
    "postgres://kaamkosh:kaamkosh@db:5432/kaamkosh",
    "postgres://kaamkosh:kaamkosh@host.docker.internal:5442/kaamkosh",
  ];
  for (const url of plain) assert.equal(ssl(url), undefined, url);
  // The URL decides when it says so: sslmode=disable stays plain, sslmode=require keeps its libpq meaning.
  assert.equal(ssl(`${remote[0]}?sslmode=disable`), undefined);
  const required = poolOptions(`${remote[0]}?sslmode=require`);
  assert.equal(required.ssl, undefined);
  assert.match(String(required.connectionString), /uselibpqcompat=true/);
  assert.equal(poolOptions(remote[0] as string).keepAlive, true);
});

// D2: the schema file used to run on every start, as one transaction: ALTER TABLE ... ENABLE ROW LEVEL SECURITY needs
// an ACCESS EXCLUSIVE lock, so a deploy queued behind a running read and every later query queued behind it.
test("on a real Postgres: a start with the schema already applied takes no table lock", {
  skip: !live,
}, async () => {
  const first = await connect(live ?? "");
  const holder = new pg.Client({ connectionString: live });
  await holder.connect();
  try {
    await holder.query("BEGIN");
    await holder.query("SELECT count(*) FROM job"); // an ACCESS SHARE lock a live request would hold
    const second = await Promise.race([
      connect(live ?? ""),
      sleep(3000).then(() => "stuck" as const),
    ]);
    assert.notEqual(second, "stuck", "the second start waited for the running read");
    if (second !== "stuck") await second.close();
  } finally {
    await holder.query("ROLLBACK");
    await holder.end();
    await first.close();
  }
});

test("on a real Postgres: a changed schema file is applied again and its hash saved", {
  skip: !live,
}, async () => {
  const first = await connect(live ?? "");
  try {
    await first.query("UPDATE schema_version SET hash = 'an older file'");
    await first.query("DROP INDEX IF EXISTS customer_shop");
    await (await connect(live ?? "")).close();
    const index = await first.query("SELECT 1 FROM pg_indexes WHERE indexname = 'customer_shop'");
    assert.equal(index.length, 1, "the file ran again and made the index");
    const rows = await first.query<{ hash: string }>("SELECT hash FROM schema_version");
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0]?.hash, "an older file");
  } finally {
    await first.close();
  }
});

// D6: two servers starting at once on an empty database both saw it empty and both seeded; one crashed.
test("on a real Postgres: two servers starting together take turns at the start-up lock", {
  skip: !live,
}, async () => {
  const a = await connect(live ?? "");
  const b = await connect(live ?? "");
  try {
    const order: string[] = [];
    await Promise.all([
      a.exclusive(async () => {
        order.push("a-in");
        await sleep(150);
        order.push("a-out");
      }),
      b.exclusive(async () => {
        order.push("b-in");
        await sleep(10);
        order.push("b-out");
      }),
    ]);
    assert.match(order.join(" "), /^(a-in a-out b-in b-out|b-in b-out a-in a-out)$/);
  } finally {
    await a.close();
    await b.close();
  }
});

// D3: a transaction took its pool connection before it waited for the shop's lock, so five saves for one shop held
// all five connections and every other request, and the health check, waited for them.
test("on a real Postgres: one busy shop cannot use up the pool", { skip: !live }, async () => {
  const pgdb = await connect(live ?? "");
  try {
    await clear(pgdb);
    await pgdb.query("INSERT INTO shop (name, kind) VALUES ('Busy', 'team')");
    const s = (await pgdb.query<{ id: number }>("SELECT id FROM shop"))[0]?.id ?? 0;
    let open = () => {};
    const gate = new Promise<void>((r) => {
      open = r;
    });
    const entered: number[] = [];
    const saves = [1, 2, 3, 4, 5, 6, 7].map((i) =>
      pgdb.tx(s, async () => {
        entered.push(i);
        await gate;
      }),
    );
    await sleep(200);
    const read = await Promise.race([
      pgdb.query<{ one: number }>("SELECT 1 AS one"),
      sleep(2000).then(() => "starved" as const),
    ]);
    open();
    await Promise.all(saves);
    assert.deepEqual(read, [{ one: 1 }], "a read waited for a connection the busy shop held");
    assert.deepEqual(entered, [1, 2, 3, 4, 5, 6, 7], "the shop's saves ran in the order they came");
    await clear(pgdb);
  } finally {
    await pgdb.close();
  }
});

test("purgeOld deletes OTP requests older than two days and keeps newer ones", async () => {
  const now = new Date("2026-12-12T06:00:00.000Z");
  const at = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
  for (const [ref, h] of [
    ["old", 49],
    ["new", 47],
  ] as const)
    await db.query(
      "INSERT INTO otp_request (phone, purpose, provider, ref, created_at, expires_at) VALUES ('9876543210', 'login', 'fake', $1, $2, $2)",
      [ref, at(h)],
    );
  await purgeOld(db, now);
  const rows = await db.query<{ ref: string }>("SELECT ref FROM otp_request");
  assert.deepEqual(
    rows.map((r) => r.ref),
    ["new"],
  );
});
