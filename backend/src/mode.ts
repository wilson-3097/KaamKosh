// Which services this user can use right now (design 2 and 9). Two switches, each set by whether its key is
// present; a cap or a refusal can switch one off. An app decides the mic from `speech` alone.
import type { Mode } from "@kaamkosh/shared/types";
import type { Deps } from "./app.ts";
import { PROVIDER_DAILY_CAP, VOICE_CAP_PER_USER } from "./config.ts";
import type { Db } from "./db.ts";
import { backends } from "./llm.ts";
import { whisperKey } from "./stt.ts";
import { isOff } from "./switches.ts";
import { istDay } from "./time.ts";

/** What the daily counters count: speech sentences, and sentences read by a model (whichever provider answered). */
export type Provider = "sarvam" | "model";

const set = (v: string | undefined): boolean => typeof v === "string" && v.trim() !== "";

export async function modeFor(deps: Deps, user: { id: number } | null): Promise<Mode> {
  // Speech is on while Sarvam, or Groq's Whisper as its backup, has a key and is not switched off.
  let speech =
    (set(deps.env.SARVAM_API_KEY) && !isOff(deps, "sarvam")) ||
    (whisperKey(deps.env) !== "" && !isOff(deps, "whisper"));
  // On while some provider with a key is not switched off (a refusal, a rate limit or a failure skips it for a
  // while). The base URL and the model have defaults (plan decision 11): a key is all a provider needs.
  let model = backends(deps.env).some((b) => !isOff(deps, b.slot));
  let limited = false;

  if (user) {
    const day = istDay(deps.now());
    // One statement: the user's counters and today's provider counts.
    const [u] = await deps.db.query<{
      voice_day: string | null;
      voice_count: number;
      no_voice_cap: boolean;
      usage: Partial<Record<Provider, number>>;
    }>(
      `SELECT voice_day, voice_count, no_voice_cap,
              (SELECT coalesce(jsonb_object_agg(provider, count), '{}') FROM usage WHERE day = $2) AS usage
         FROM "user" WHERE id = $1`,
      [user.id, day],
    );
    // Nothing limits a judge (Wilson, 27 Nov night): a kit user has no cap, and the counters do not hide a judge's mic.
    if (u && !u.no_voice_cap) {
      const used = (p: Provider) => u.usage[p] ?? 0;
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
  await db.query(
    `INSERT INTO usage (day, provider, count)
     SELECT $1, 'model', 1 FROM "user" WHERE id = $2 AND NOT no_voice_cap
     ON CONFLICT (day, provider) DO UPDATE SET count = usage.count + 1`,
    [istDay(now), userId],
  );
}
