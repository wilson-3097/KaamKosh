// POST /api/tts {text, lang}: the app's spoken line as audio bytes, so it sounds where the browser's own voice is
// silent. X-TTS-Provider says who made it ("sarvam", "elevenlabs"; a cached line keeps its maker).
import type { FastifyInstance } from "fastify";
import type { Deps } from "../app.ts";
import { LIMITS, SPEECH_LANGS, type SpeechLang } from "../config.ts";
import { ApiException, badRequest } from "../errors.ts";
import { countTts, ttsOver } from "../mode.ts";
import { synthesize, TTS_MAX_CHARS, ttsCache } from "../tts.ts";
import { type AuthHook, limiterOf } from "./auth.ts";

export function registerTts(app: FastifyInstance, deps: Deps, authHook: AuthHook): void {
  const take = limiterOf(deps.now, LIMITS.ttsPerUser);
  const cache = ttsCache(); // per app: one call per line per server run
  app.post("/api/tts", { onRequest: authHook }, async (req, reply) => {
    const body = (req.body ?? {}) as { text?: unknown; lang?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || typeof body.lang !== "string" || !Object.hasOwn(SPEECH_LANGS, body.lang))
      throw badRequest();
    if (Array.from(text).length > TTS_MAX_CHARS) throw new ApiException(413, "too_large");
    const lang = body.lang as SpeechLang;
    const key = `${lang}\u0000${text}`;
    const started = performance.now();
    // Never the text: provider, time, cache hit, language and length only.
    const note = (provider: string, cached: boolean) =>
      req.log.info({
        tts: {
          provider,
          ms: Math.round(performance.now() - started),
          cached,
          lang,
          chars: Array.from(text).length,
        },
      });
    let audio = cache.get(key);
    if (audio) note(audio.provider, true);
    else {
      take(`u${req.auth.userId}`, reply); // only a line that calls a provider costs a slot
      // A ceiling for the day (all users, or this user): the app falls back to the browser's voice.
      if (await ttsOver(deps, req.auth.userId)) {
        note("capped", false);
        return reply.code(503).send({ error: "tts_unavailable" });
      }
      const counts: Promise<unknown>[] = [];
      const made = await synthesize(text, lang, deps, undefined, {
        onCall: () => {
          counts.push(countTts(deps.db, req.auth.userId, deps.now()).catch(() => undefined));
        },
      });
      await Promise.all(counts);
      // Neither provider: the app falls back to the browser's voice.
      if ("error" in made) {
        note(made.error, false);
        return reply.code(503).send({ error: "tts_unavailable" });
      }
      audio = made;
      cache.set(key, audio);
      note(audio.provider, false);
    }
    return reply
      .header("content-type", audio.type)
      .header("cache-control", "private, max-age=86400")
      .header("x-tts-provider", audio.provider)
      .send(Buffer.from(audio.bytes));
  });
}
