// Which services this user can use right now (design 2 and 9). Two switches, each set by whether its key is
// present; a cap or a refusal can switch one off. An app decides the mic from `speech` alone.
import type { Mode } from "@kaamkosh/shared/types";
import type { Deps } from "./app.ts";
import {
  LLM_DEFAULT_BASE_URL,
  LLM_DEFAULT_MODEL,
  PROVIDER_DAILY_CAP,
  PROVIDER_OFF_MS,
  VOICE_CAP_PER_USER,
} from "./config.ts";
import type { Db } from "./db.ts";
import { istDay } from "./time.ts";

export type Provider = "sarvam" | "model";

const set = (v: string | undefined): boolean => typeof v === "string" && v.trim() !== "";

/** The model is on only when a key and a base URL and a model are all known (plan decision 11). */
export function modelOn(env: Deps["env"]): boolean {
  return (
    set(env.LLM_API_KEY) &&
    (set(env.LLM_BASE_URL) || LLM_DEFAULT_BASE_URL !== "") &&
    (set(env.LLM_MODEL) || LLM_DEFAULT_MODEL !== "")
  );
}

// A provider that answered "payment" or "auth" is switched off for everyone for 10 minutes, then tried again.
// Kept in memory, per app (keyed by its env object); one instance runs (plan decision 21).
const offUntil = new WeakMap<object, Map<Provider, number>>();

export function switchOff(deps: Deps, provider: Provider): void {
  const m = offUntil.get(deps.env) ?? new Map<Provider, number>();
  m.set(provider, deps.now().getTime() + PROVIDER_OFF_MS);
  offUntil.set(deps.env, m);
}
const isOff = (deps: Deps, provider: Provider): boolean =>
  (offUntil.get(deps.env)?.get(provider) ?? 0) > deps.now().getTime();

export async function modeFor(deps: Deps, user: { id: number } | null): Promise<Mode> {
  let speech = set(deps.env.SARVAM_API_KEY) && !isOff(deps, "sarvam");
  let model = modelOn(deps.env) && !isOff(deps, "model");
  let limited = false;

  if (user) {
    const day = istDay(deps.now());
    const [u] = await deps.db.query<{
      voice_day: string | null;
      voice_count: number;
      no_voice_cap: boolean;
    }>('SELECT voice_day, voice_count, no_voice_cap FROM "user" WHERE id = $1', [user.id]);
    // Nothing limits a judge (Wilson, 27 Nov night): a kit user has no cap, and the counters do not hide a judge's mic.
    if (u && !u.no_voice_cap) {
      const usage = await deps.db.query<{ provider: Provider; count: number }>(
        "SELECT provider, count FROM usage WHERE day = $1",
        [day],
      );
      const used = (p: Provider) => usage.find((x) => x.provider === p)?.count ?? 0;
      if (speech && u.voice_day === day && u.voice_count >= VOICE_CAP_PER_USER) {
        speech = false;
        limited = true;
      }
      if (speech && used("sarvam") >= PROVIDER_DAILY_CAP.sarvam) {
        speech = false;
        limited = true;
      }
      if (model && used("model") >= PROVIDER_DAILY_CAP.model) {
        model = false;
        limited = true;
      }
    }
  }
  return { speech: speech ? "sarvam" : "none", nlu: model ? "model" : "rules", limited };
}

/** Counts a spoken sentence: one for the user's day and one for the provider's day. Judge-kit users count for neither. */
export async function countSpeech(db: Db, userId: number, now: Date): Promise<void> {
  const day = istDay(now);
  const rows = await db.query<{ id: number }>(
    `UPDATE "user" SET voice_count = CASE WHEN voice_day = $2 THEN voice_count + 1 ELSE 1 END, voice_day = $2
      WHERE id = $1 AND NOT no_voice_cap RETURNING id`,
    [userId, day],
  );
  if (rows.length > 0) await countProvider(db, "sarvam", now);
}

/** Adds one to a provider's counter for today, in one statement, so two requests at once add two. */
export async function countProvider(db: Db, provider: Provider, now: Date): Promise<void> {
  await db.query(
    "INSERT INTO usage (day, provider, count) VALUES ($1, $2, 1) ON CONFLICT (day, provider) DO UPDATE SET count = usage.count + 1",
    [istDay(now), provider],
  );
}

/** Counts a model call for a user who has a cap; judges' calls do not count. */
export async function countModel(db: Db, userId: number, now: Date): Promise<void> {
  const rows = await db.query('SELECT 1 FROM "user" WHERE id = $1 AND NOT no_voice_cap', [userId]);
  if (rows.length > 0) await countProvider(db, "model", now);
}
