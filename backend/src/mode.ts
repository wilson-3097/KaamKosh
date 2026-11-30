// Which services this user can use right now (design 2 and 9). Two switches, each set by whether its key is
// present; a cap or a refusal can switch one off. An app decides the mic from `speech` alone.
import type { Mode } from "@kaamkosh/shared/types";
import type { Deps } from "./app.ts";
import { dailyCaps, PROVIDER_DAILY_CAP, VOICE_CAP_PER_USER } from "./config.ts";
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

  const caps = dailyCaps(deps.env);
  const day = istDay(deps.now());
  // One statement: today's counts (all users) and, for a user, theirs.
  const [u] = await deps.db.query<{
    voice_day: string | null;
    voice_count: number;
    no_voice_cap: boolean;
    usage: Record<string, number>;
  }>(
    `SELECT ${user ? "voice_day, voice_count, no_voice_cap" : "NULL::text AS voice_day, 0 AS voice_count, true AS no_voice_cap"},
            (SELECT coalesce(jsonb_object_agg(provider, count), '{}') FROM usage WHERE day = $2
              AND provider IN ('sarvam', 'model', 'sarvam_all', 'model_all', 'model:u' || $1::int::text)) AS usage
       FROM (SELECT 1) one LEFT JOIN "user" ON id = $1::int`,
    [user?.id ?? 0, day],
  );
  if (u) {
    const used = (p: string) => u.usage[p] ?? 0;
    const voiceToday = u.voice_day === day ? u.voice_count : 0;
    // The ceiling over everyone, judges included.
    const speechOut = used("sarvam_all") >= caps.speechAll;
    const modelOut = used("model_all") >= caps.modelAll;
    // Judges are not capped as testers are, only at the generous exempt numbers; others at the user and provider caps.
    const exempt = !!user && u.no_voice_cap;
    const capped = !!user && !u.no_voice_cap;
    const voiceOut = user && voiceToday >= (exempt ? caps.exemptVoice : VOICE_CAP_PER_USER);
    if (
      speech &&
      (speechOut || voiceOut || (capped && used("sarvam") >= PROVIDER_DAILY_CAP.sarvam))
    ) {
      speech = false;
      limited = true;
    }
    if (
      model &&
      (modelOut ||
        (capped && used("model") >= PROVIDER_DAILY_CAP.model) ||
        (exempt && used(`model:u${user.id}`) >= caps.exemptModel))
    ) {
      model = false;
      limited = true;
    }
  }
  return { speech: speech ? "sarvam" : "none", nlu: model ? "model" : "rules", limited };
}

/** Counts a spoken sentence: the user's day, the all-users day, and for a capped user the provider's day. */
export async function countSpeech(db: Db, userId: number, now: Date): Promise<void> {
  const day = istDay(now);
  const rows = await db.query<{ no_voice_cap: boolean }>(
    `UPDATE "user" SET voice_count = CASE WHEN voice_day = $2 THEN voice_count + 1 ELSE 1 END, voice_day = $2
      WHERE id = $1 RETURNING no_voice_cap`,
    [userId, day],
  );
  await countProvider(db, "sarvam_all", now);
  if (rows[0] && !rows[0].no_voice_cap) await countProvider(db, "sarvam", now);
}

/** Adds one to a counter for today, in one statement, so two requests at once add two. */
export async function countProvider(db: Db, provider: string, now: Date): Promise<void> {
  await db.query(
    "INSERT INTO usage (day, provider, count) VALUES ($1, $2, 1) ON CONFLICT (day, provider) DO UPDATE SET count = usage.count + 1",
    [istDay(now), provider],
  );
}

/** Counts a model call: always for the all-users day, then for a capped user's provider day or a judge's own day. */
export async function countModel(db: Db, userId: number, now: Date): Promise<void> {
  await countProvider(db, "model_all", now);
  const [u] = await db.query<{ no_voice_cap: boolean }>(
    'SELECT no_voice_cap FROM "user" WHERE id = $1',
    [userId],
  );
  if (u) await countProvider(db, u.no_voice_cap ? `model:u${userId}` : "model", now);
}
