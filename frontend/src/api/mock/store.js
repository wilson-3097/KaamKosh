// Where the mock world lives: localStorage, re-seeded when the stored seed day is not today.

import { istDay } from "@/lib/format.js";
import { readStored, writeStored } from "@/lib/storage.js";
import { DB_VERSION, seed } from "./db.js";

export const STORE_KEY = "kk.mock.v1";

let db = null;
let clock = null;

/** Things that live for this page only, as on the real server: login tries and once-only answers. */
export const memory = { tries: new Map(), replays: new Map() };

/** The current moment. Tests can pin it with setMockNow. */
export function now() {
  return clock ? new Date(clock()) : new Date();
}

/** Pin the mock's clock: a Date, a timestamp, a function returning one, or null for the real clock. */
export function setMockNow(value) {
  if (value === null || value === undefined) clock = null;
  else clock = typeof value === "function" ? value : () => value;
}

/** Sessions of the five seeded people survive a re-seed, so a new day does not log anyone out. */
function keptSessions(old) {
  const kept = {};
  for (const [token, session] of Object.entries(old?.sessions ?? {})) {
    if (session.user_id <= 5) kept[token] = { user_id: session.user_id, last: null, recent: null };
  }
  return kept;
}

function reseed(old, keepSessions) {
  db = seed(now());
  if (keepSessions) db.sessions = keptSessions(old);
  memory.replays.clear();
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
  if (!db || db.v !== DB_VERSION || db.seedDay !== istDay(now())) reseed(db, true);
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
  reseed(old, keepSessions);
}
