// The only place that knows which Postgres driver is in use. Everything else sees `Db`.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { SESSION_MAX_DAYS, SIGNUP_OTP_MS } from "./config.ts";

export type Db = {
  query<T>(text: string, params?: unknown[]): Promise<T[]>;
  /** BEGIN; take the shop's advisory lock when a shop is given; COMMIT, or ROLLBACK when fn throws. */
  tx<T>(shopId: number | null, fn: (q: Db) => Promise<T>): Promise<T>;
  /** Runs fn while this server holds the database's start-up lock, so two servers starting together (a deploy
   * beside the old task) take turns: the first seeds, the second finds the shops and does not. */
  exclusive<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const SCHEMA_HASH = createHash("sha256").update(schema).digest("hex");
// The start-up lock's advisory key. A shop's own lock is its id, a small integer, so this never meets one.
const BOOT_LOCK = 4_242_000_001;

// Type parsers (plan decision 18): bigint sums and counts become numbers, a date stays
// "YYYY-MM-DD" text, and a timestamptz becomes ISO text ending in "Z".
function parseInt8(s: string): number {
  return Number(s);
}
function parseDate(s: string): string {
  return s;
}
function parseTimestamptz(s: string): string {
  const withT = s.replace(" ", "T");
  const withZone = /[+-]\d\d$/.test(withT) ? `${withT}:00` : withT;
  return new Date(withZone).toISOString();
}

const PG_INT8 = 20;
const PG_DATE = 1082;
const PG_TIMESTAMPTZ = 1184;

function wrapQuery(run: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>): Db {
  const self: Db = {
    async query<T>(text: string, params?: unknown[]) {
      const r = await run(text, params);
      return r.rows as T[];
    },
    // Already inside a transaction: the caller's transaction covers this one too.
    tx: (_shopId, fn) => fn(self),
    exclusive: (fn) => fn(),
    close: async () => {},
  };
  return self;
}

// A database on another host (Supabase, RDS) is reached over TLS unless the URL says sslmode itself: "encrypt, do not
// verify the certificate", which is what libpq's sslmode=require means and all a managed database's own CA allows.
// A local one, and a compose service such as `db` (a name with no dot), is plain. `sslmode=disable` keeps a remote one plain.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "host.docker.internal"]);
function wantsTls(url: string): boolean {
  if (/[?&]sslmode=/.test(url)) return false; // the URL decides
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return !(LOCAL_HOSTS.has(host) || host.endsWith(".localhost") || !host.includes("."));
}

/** The pool's settings for a database URL. Exported for its test. */
export function poolOptions(url: string): pg.PoolConfig {
  // node-postgres reads sslmode=require as verify-full, which fails against Supabase's own CA.
  // uselibpqcompat restores the libpq meaning.
  const connectionString =
    /sslmode=require/.test(url) && !/uselibpqcompat/.test(url)
      ? `${url}${url.includes("?") ? "&" : "?"}uselibpqcompat=true`
      : url;
  return {
    connectionString,
    ...(wantsTls(url) && { ssl: { rejectUnauthorized: false } }),
    max: 5,
    connectionTimeoutMillis: 5000, // a paused database fails health with 503 instead of hanging
    statement_timeout: 15_000,
    query_timeout: 20_000, // the same, as the client sees it: a connection that goes quiet does not hold a request
    keepAlive: true, // a load balancer's idle timeout does not drop a quiet pool
  };
}

/** Runs fn on a connection of its own that holds the start-up lock; closing the connection frees the lock. */
async function withBootLock<T>(
  options: pg.PoolConfig,
  fn: (c: pg.Client) => Promise<T>,
): Promise<T> {
  const { max: _max, statement_timeout: _statement, query_timeout: _query, ...rest } = options;
  const c = new pg.Client(rest);
  c.on("error", (err) => console.error("database start-up connection error:", err.message));
  await c.connect();
  try {
    await c.query("SELECT pg_advisory_lock($1)", [BOOT_LOCK]); // the second server waits here
    return await fn(c);
  } finally {
    await c.end().catch(() => {});
  }
}

/** Applies schema.sql when it is not the file last applied. Every statement in it takes a table lock (an ALTER
 * TABLE takes an exclusive one) that a running request makes it wait for, and everything behind it waits too. So a
 * start that finds its own file's hash saved runs none of it, and one that does run it gives up after 10 s of
 * waiting for a lock instead of holding the queue. */
async function applySchema(c: pg.Client): Promise<void> {
  const known = await c.query("SELECT to_regclass('schema_version') IS NOT NULL AS known");
  if (known.rows[0]?.known) {
    const seen = await c.query("SELECT hash FROM schema_version WHERE id = 1");
    if (seen.rows[0]?.hash === SCHEMA_HASH) return;
  }
  await c.query("SET lock_timeout = '10s'");
  await c.query(schema);
  await c.query(
    `INSERT INTO schema_version (id, hash) VALUES (1, $1)
     ON CONFLICT (id) DO UPDATE SET hash = excluded.hash, applied_at = now()`,
    [SCHEMA_HASH],
  );
}

// One transaction at a time per shop in this process, queued before it takes a pool connection. The database's
// advisory lock still orders shops across processes, but a transaction that waits on it holds a connection, so five
// saves for one busy shop used to hold all five and every other request waited for them.
const shopTurns = new Map<number, Promise<unknown>>();
async function inShopTurn<T>(shopId: number, fn: () => Promise<T>): Promise<T> {
  const before = shopTurns.get(shopId) ?? Promise.resolve();
  const mine = before.then(fn); // `before` never rejects: its failure is the caller's, already thrown there
  const after = mine.catch(() => {});
  shopTurns.set(shopId, after);
  try {
    return await mine;
  } finally {
    if (shopTurns.get(shopId) === after) shopTurns.delete(shopId);
  }
}

export async function connect(url: string): Promise<Db> {
  pg.types.setTypeParser(PG_INT8, parseInt8);
  pg.types.setTypeParser(PG_DATE, parseDate);
  pg.types.setTypeParser(PG_TIMESTAMPTZ, parseTimestamptz);
  const options = poolOptions(url);
  const pool = new pg.Pool(options);
  // An idle client can be dropped by the server; that must not crash the process.
  pool.on("error", (err) => console.error("database pool error:", err.message));
  await withBootLock(options, applySchema);
  const run = async <T>(shopId: number | null, fn: (q: Db) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      if (shopId !== null) await client.query("SELECT pg_advisory_xact_lock($1)", [shopId]);
      const out = await fn(wrapQuery((text, params) => client.query(text, params)));
      await client.query("COMMIT");
      return out;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  };
  const db: Db = {
    ...wrapQuery((text, params) => pool.query(text, params)),
    tx: (shopId, fn) =>
      shopId === null ? run(null, fn) : inShopTurn(shopId, () => run(shopId, fn)),
    exclusive: (fn) => withBootLock(options, () => fn()),
    close: () => pool.end(),
  };
  return db;
}

export async function connectTest(): Promise<Db> {
  // Imported here, not at the top: PGlite is a dev dependency and the image does not carry it.
  const { PGlite, types: pgliteTypes } = await import("@electric-sql/pglite");
  const lite = new PGlite({
    parsers: {
      [pgliteTypes.INT8]: parseInt8,
      [pgliteTypes.DATE]: parseDate,
      [pgliteTypes.TIMESTAMPTZ]: parseTimestamptz,
    },
  });
  await lite.exec(schema);
  return {
    ...wrapQuery((text, params) => lite.query(text, params)),
    // PGlite has one connection; its own transaction() holds it until commit, so two
    // transactions run one after the other, as the advisory lock makes them on Postgres.
    tx: (shopId, fn) =>
      lite.transaction(async (t) => {
        if (shopId !== null) await t.query("SELECT pg_advisory_xact_lock($1)", [shopId]);
        return fn(wrapQuery((text, params) => t.query(text, params)));
      }),
    close: () => lite.close(),
  };
}

const TABLES =
  'shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, signup_pending, otp_request, community_member, community_post, community_reply, community_rate';

/** Deletes every row of every table and restarts the ids. Used by the reseed and by tests. */
export async function clearAll(db: Db): Promise<void> {
  await db.query(`TRUNCATE ${TABLES} RESTART IDENTITY CASCADE`);
}

export const REQUEST_LOG_DAYS = 7;
export const SESSION_IDLE_DAYS = 30;

/** Deletes request_log rows older than 7 days, sessions idle for over 30 days or older than SESSION_MAX_DAYS (their request_log rows go with
 * them) and sign-ups whose OTP has expired. The server runs it at start and hourly; a replay older than that is
 * never asked for. */
export async function purgeOld(db: Db, now: Date): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  await db.query("DELETE FROM request_log WHERE created_at < $1", [ago(REQUEST_LOG_DAYS)]);
  // The sentence traces hold names and amounts: kept 30 days, enough to learn from and no longer.
  await db.query("DELETE FROM say_trace WHERE created_at < $1", [ago(30)]);
  // A finished read-back is never asked for again; its copy of the sentence goes after a day.
  await db.query(
    "DELETE FROM held_save WHERE state IN ('committed', 'cancelled') AND created_at < $1",
    [ago(1)],
  );
  await db.query("DELETE FROM session WHERE last_seen_at < $1 OR created_at < $2", [
    ago(SESSION_IDLE_DAYS),
    ago(SESSION_MAX_DAYS),
  ]);
  await db.query("DELETE FROM otp_request WHERE created_at < $1", [ago(2)]);
  await db.query("DELETE FROM signup_pending WHERE created_at <= $1", [
    new Date(now.getTime() - SIGNUP_OTP_MS).toISOString(),
  ]);
}

export async function isEmpty(db: Db): Promise<boolean> {
  const rows = await db.query<{ n: number }>("SELECT count(*) AS n FROM shop");
  return (rows[0]?.n ?? 0) === 0;
}
