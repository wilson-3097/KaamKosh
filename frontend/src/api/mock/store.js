// Where the mock world lives: localStorage. The demo data is seeded again when the stored seed
// day is not today; what sign-up made (accounts, their shops and their work) is kept.

import { istDay } from "@/lib/format.js";
import { readStored, writeStored } from "@/lib/storage.js";
import { DB_VERSION, seed } from "./db.js";

export const STORE_KEY = "kk.mock.v1";

let db = null;
let clock = null;

/** Things that live for this page only, as on the real server: login tries and once-only answers. */
export const memory = { tries: new Map(), replays: new Map(), held: new Map() };

/** The current moment. Tests can pin it with setMockNow. */
export function now() {
  return clock ? new Date(clock()) : new Date();
}

/** Pin the mock's clock: a Date, a timestamp, a function returning one, or null for the real clock. */
export function setMockNow(value) {
  if (value === null || value === undefined) clock = null;
  else clock = typeof value === "function" ? value : () => value;
}

/** Sessions of people who are still in the world survive a re-seed: a new day logs no one out. */
function keptSessions(old, users) {
  const kept = {};
  for (const [token, session] of Object.entries(old?.sessions ?? {})) {
    if (users.some((u) => u.id === session.user_id)) {
      kept[token] = { user_id: session.user_id, last: null, recent: null };
    }
  }
  return kept;
}

/**
 * Carry what sign-up made into a fresh seed: the people, the shops they opened and all the work
 * of those shops. Only the demo data of the two seeded shops starts again (someone who joined
 * the seeded team keeps the login, and finds that shop's demo day as new).
 */
function keepSignedUp(fresh, old) {
  const seeded = { users: fresh.users.length, shops: fresh.shops.length };
  const shops = old.shops.filter((s) => s.id > seeded.shops);
  const mine = new Set(shops.map((s) => s.id));
  const ofShop = (row) => mine.has(row.shop_id);
  const jobs = old.jobs.filter(ofShop);
  const jobIds = new Set(jobs.map((j) => j.id));
  const ofJob = (row) => jobIds.has(row.job_id);

  fresh.users.push(...old.users.filter((u) => u.id > seeded.users));
  fresh.shops.push(...shops);
  fresh.customers.push(...old.customers.filter(ofShop));
  fresh.vehicles.push(...old.vehicles.filter(ofShop));
  fresh.jobs.push(...jobs);
  fresh.updates.push(...old.updates.filter(ofJob));
  fresh.changes.push(...old.changes.filter(ofJob));
  fresh.signups = { ...old.signups };
  // New rows never take the id of a kept one.
  for (const name of Object.keys(fresh.seq)) {
    fresh.seq[name] = Math.max(fresh.seq[name], old.seq?.[name] ?? 0);
  }
}

/**
 * Seed the world again. `keep` says what of the old world stays:
 * "accounts" (a new day): sign-up accounts with their work, and every session of a living user;
 * "sessions" (`kkMockReset`): only the sessions of the seeded people; null: nothing.
 */
function reseed(old, keep) {
  db = seed(now());
  const usable = old?.v === DB_VERSION ? old : null;
  if (usable && keep === "accounts") keepSignedUp(db, usable);
  if (usable && keep) db.sessions = keptSessions(usable, db.users);
  memory.replays.clear();
  memory.held.clear();
  writeStored(STORE_KEY, db);
  return db;
}

/**
 * The world, read fresh from storage on every request so two tabs (a manager and a technician)
 * share it. Falls back to the copy in memory where storage is not available.
 */
export function getDb() {
  const stored = readStored(STORE_KEY);
  if (stored && stored.v === DB_VERSION) db = stored;
  if (!db || db.v !== DB_VERSION || db.seedDay !== istDay(now())) reseed(db, "accounts");
  return db;
}

/** Write the world back after a change. */
export function commit() {
  if (db) writeStored(STORE_KEY, db);
}

/** Start the world again from the seed. `window.kkMockReset()` calls this. */
export function resetMock({ keepSessions = false } = {}) {
  const old = keepSessions ? (readStored(STORE_KEY) ?? db) : null;
  memory.tries.clear();
  reseed(old, keepSessions ? "sessions" : null);
}
