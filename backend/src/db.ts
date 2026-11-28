// The only place that knows which Postgres driver is in use. Everything else sees `Db`.
import { readFileSync } from "node:fs";
import pg from "pg";
import { SIGNUP_OTP_MS } from "./config.ts";

export type Db = {
  query<T>(text: string, params?: unknown[]): Promise<T[]>;
  /** BEGIN; take the shop's advisory lock when a shop is given; COMMIT, or ROLLBACK when fn throws. */
  tx<T>(shopId: number | null, fn: (q: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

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
    close: async () => {},
  };
  return self;
}

export async function connect(url: string): Promise<Db> {
  pg.types.setTypeParser(PG_INT8, parseInt8);
  pg.types.setTypeParser(PG_DATE, parseDate);
  pg.types.setTypeParser(PG_TIMESTAMPTZ, parseTimestamptz);
  // libpq's sslmode=require means "encrypt, do not verify the certificate". node-postgres reads it as
  // verify-full, which fails against Supabase's own CA. uselibpqcompat restores the libpq meaning.
  const compat =
    /sslmode=require/.test(url) && !/uselibpqcompat/.test(url)
      ? `${url}${url.includes("?") ? "&" : "?"}uselibpqcompat=true`
      : url;
  const pool = new pg.Pool({
    connectionString: compat,
    max: 5,
    connectionTimeoutMillis: 5000, // a paused database fails health with 503 instead of hanging
    statement_timeout: 15_000,
  });
  // An idle client can be dropped by the server; that must not crash the process.
  pool.on("error", (err) => console.error("database pool error:", err.message));
  await pool.query(schema);
  const db: Db = {
    ...wrapQuery((text, params) => pool.query(text, params)),
    async tx(shopId, fn) {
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
    },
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
  'shop, "user", customer, machine, job, job_update, change_log, session, request_log, usage, chat_message, signup_pending';

/** Deletes every row of every table and restarts the ids. Used by the reseed and by tests. */
export async function clearAll(db: Db): Promise<void> {
  await db.query(`TRUNCATE ${TABLES} RESTART IDENTITY CASCADE`);
}

export const REQUEST_LOG_DAYS = 7;
export const SESSION_IDLE_DAYS = 30;

/** Deletes request_log rows older than 7 days, sessions idle for over 30 days (their request_log rows go with
 * them) and sign-ups whose OTP has expired. The server runs it at start and hourly; a replay older than that is
 * never asked for. */
export async function purgeOld(db: Db, now: Date): Promise<void> {
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  await db.query("DELETE FROM request_log WHERE created_at < $1", [ago(REQUEST_LOG_DAYS)]);
  await db.query("DELETE FROM session WHERE last_seen_at < $1", [ago(SESSION_IDLE_DAYS)]);
  await db.query("DELETE FROM signup_pending WHERE created_at <= $1", [
    new Date(now.getTime() - SIGNUP_OTP_MS).toISOString(),
  ]);
}

export async function isEmpty(db: Db): Promise<boolean> {
  const rows = await db.query<{ n: number }>("SELECT count(*) AS n FROM shop");
  return (rows[0]?.n ?? 0) === 0;
}
