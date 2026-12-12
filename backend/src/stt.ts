// The speech call: Sarvam saaras:v4 (design 2). The field names are from Sarvam's documentation of 27 Nov and stay
// unconfirmed until phone tests T1 and T4. The key is read from `deps.env` at call time and is never logged.
import type { Deps } from "./app.ts";
import {
  ELEVEN_STT_MODEL,
  ELEVEN_STT_URL,
  LLM_DEFAULT_BASE_URL,
  MAX_TEXT_CHARS,
  MIN_AUDIO_BYTES,
  MODEL_COOL_MS,
  PROVIDER_OFF_MS,
  providerOrder,
  SPEECH_LANGS,
  type SpeechLang,
  STT_LANGUAGE,
  STT_MAX_KEYTERMS,
  STT_MODE,
  STT_MODEL,
  STT_ORDER,
  STT_TIMEOUT_MS,
  STT_URL,
  WHISPER_DEFAULT_MODEL,
  WHISPER_TIMEOUT_MS,
} from "./config.ts";
import { findNumbers, tokenize } from "./say/numbers.ts";
import { isOff, switchOff } from "./switches.ts";

/** A recording as the routes read it from the form. */
export type Audio = { bytes: Uint8Array; type: string; name: string; lang?: SpeechLang };

/** `raw` is the full text as heard, never cut; `text` is what the sentence loop reads. `engine` says who heard it. */
export type Engine = "sarvam" | "elevenlabs" | "whisper";
/** One engine call, for the route's log: `why` is "ok" for the one that heard. Never holds text. */
export type SttAttempt = { engine: Engine; why: "ok" | Why; ms: number };
type Why = "timeout" | "rate_limit" | "payment" | "auth" | "failed";
type Heard = {
  ok: true;
  text: string;
  raw: string;
  engine: Engine;
  ms: number;
  lang?: SpeechLang;
};
type FailedStt = { ok: false; why: Why; engine: Engine; ms: number };
export type SttResult = Heard | FailedStt;
/** What transcribe returns: the result and every engine call made, in order. */
export type Transcribed = SttResult & { attempts: SttAttempt[] };

/** Letters of the scripts of other Indian languages and Urdu: not one of the five we speak. */
const OTHER_SCRIPT = /[\u0600-\u06FF\u0A00-\u0AFF\u0B00-\u0B7F\u0C00-\u0C7F\u0D00-\u0D7F]/;

// ElevenLabs names the language heard in ISO 639-3 ("kan"): the five we speak.
const ISO3: Record<string, SpeechLang> = { hin: "hi", eng: "en", kan: "kn", ben: "bn", tam: "ta" };

/** Sarvam's "hi-IN" (or ElevenLabs' "hin") as our "hi", when it is one of the five we speak. */
function spoken(code: unknown): SpeechLang | undefined {
  const raw = typeof code === "string" ? code.toLowerCase() : "";
  if (ISO3[raw]) return ISO3[raw];
  const lang = raw.slice(0, 2);
  return Object.hasOwn(SPEECH_LANGS, lang) ? (lang as SpeechLang) : undefined;
}

function whyOf(status: number): Why {
  if (status === 429) return "rate_limit";
  if (status === 402) return "payment";
  if (status === 401 || status === 403) return "auth";
  return "failed";
}

function form(audio: Audio, keyterms: string[], guess = false): FormData {
  const f = new FormData();
  f.append("file", new Blob([audio.bytes], { type: audio.type }), audio.name);
  f.append("model", STT_MODEL);
  f.append("mode", STT_MODE);
  // No language asked for: Sarvam hears whichever one was spoken ("unknown" is its auto-detect).
  // `guess`: the auto-detect heard a language we do not take (a short "Undo." came back in Gujarati): ask in Hindi
  f.append(
    "language_code",
    audio.lang ? (SPEECH_LANGS[audio.lang] ?? STT_LANGUAGE) : guess ? STT_LANGUAGE : "unknown",
  );
  if (keyterms.length > 0) f.append("keyterms", JSON.stringify(keyterms));
  return f;
}

/**
 * Heard text is held to what typed text may be: no NUL byte (Postgres refuses it), at most 300 code points. The cut
 * falls between words, and a number that touches it goes whole: half of one reads as another ("do hazaar paanch" for
 * "do hazaar paanch sau" is 2,005, not 2,500).
 */
export function limitHeard(heard: string): string {
  const all = Array.from(heard.replaceAll("\u0000", "").trim());
  if (all.length <= MAX_TEXT_CHARS) return all.join("");
  const head = all.slice(0, MAX_TEXT_CHARS);
  if (!/\s/.test(all[MAX_TEXT_CHARS] ?? "")) {
    while (head.length > 0 && !/\s/.test(head[head.length - 1] ?? "")) head.pop(); // the cut is inside a word
  }
  let text = head.join("").trimEnd();
  const { tokens } = tokenize(text);
  const last = findNumbers(tokens).at(-1);
  if (last && last.end === tokens.length) text = text.slice(0, tokens[last.start]?.start).trimEnd();
  return text;
}

/** Sarvam. Never throws. */
async function sarvam(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number = STT_TIMEOUT_MS,
): Promise<SttResult> {
  const started = performance.now();
  const ms = () => Math.max(1, Math.round(performance.now() - started));
  const key = deps.env.SARVAM_API_KEY;
  if (!key) return { ok: false, why: "auth", engine: "sarvam", ms: ms() };
  const terms = [...new Set(keyterms.map((t) => t.trim()).filter(Boolean))].slice(
    0,
    STT_MAX_KEYTERMS,
  );
  const signal = AbortSignal.timeout(timeoutMs);

  const send = (withTerms: string[], guess = false) =>
    deps.fetch(STT_URL, {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form(audio, withTerms, guess),
      signal,
    });
  try {
    let res = await send(terms);
    // shortcut: if the field format of key terms is wrong, Sarvam answers 400 or 422. Try once without them
    // so speech still works; T1 and T4 settle the format.
    if ((res.status === 400 || res.status === 422) && terms.length > 0) res = await send([]);
    if (!res.ok) return { ok: false, why: whyOf(res.status), engine: "sarvam", ms: ms() };
    let data = (await res.json()) as { transcript?: unknown; language_code?: unknown };
    // Auto-detect on a short clip can pick Gujarati, Punjabi or Urdu letters for what is Hindi or English: once more, in Hindi.
    if (!audio.lang && typeof data.transcript === "string" && OTHER_SCRIPT.test(data.transcript)) {
      const again = await send(terms, true);
      if (again.ok) data = (await again.json()) as typeof data;
    }
    if (typeof data.transcript !== "string")
      return { ok: false, why: "failed", engine: "sarvam", ms: ms() };
    return {
      ok: true,
      text: limitHeard(data.transcript),
      raw: data.transcript.replaceAll("\u0000", "").trim(),
      engine: "sarvam",
      ms: ms(),
      // the language Sarvam heard (it detects it when none was asked for), so the reply can come in it
      ...(spoken(data.language_code) && { lang: spoken(data.language_code) }),
    };
  } catch (err) {
    const aborted =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return { ok: false, why: aborted ? "timeout" : "failed", engine: "sarvam", ms: ms() };
  }
}

// ---------------------------------------------------------------- ElevenLabs' Scribe

/** A key term Scribe takes: at most 50 characters and 5 words, none of < > { } [ ] \. */
const scribeTerm = (t: string) =>
  t.length <= 50 && t.split(/\s+/).length <= 5 && !/[<>{}[\]\\]/.test(t);

/** ElevenLabs. Never throws. */
async function elevenlabs(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number,
): Promise<SttResult> {
  const started = performance.now();
  const ms = () => Math.max(1, Math.round(performance.now() - started));
  const key = trimmed(deps.env.ELEVENLABS_API_KEY);
  if (!key) return { ok: false, why: "auth", engine: "elevenlabs", ms: ms() };
  const terms = [...new Set(keyterms.map((t) => t.trim()).filter(Boolean))]
    .filter(scribeTerm)
    .slice(0, STT_MAX_KEYTERMS);
  const signal = AbortSignal.timeout(timeoutMs);
  const send = (withTerms: string[]) => {
    const f = new FormData();
    f.append("file", new Blob([audio.bytes], { type: audio.type }), audio.name);
    f.append("model_id", trimmed(deps.env.ELEVENLABS_STT_MODEL) || ELEVEN_STT_MODEL);
    // No language asked for: Scribe detects it, as Sarvam's "unknown" does.
    if (audio.lang) f.append("language_code", audio.lang);
    f.append("tag_audio_events", "false");
    for (const t of withTerms) f.append("keyterms", t);
    return deps.fetch(ELEVEN_STT_URL, {
      method: "POST",
      headers: { "xi-api-key": key },
      body: f,
      signal,
    });
  };
  try {
    let res = await send(terms);
    // as with Sarvam: a refused key-terms field must not cost the sentence
    if ((res.status === 400 || res.status === 422) && terms.length > 0) res = await send([]);
    if (!res.ok) return { ok: false, why: whyOf(res.status), engine: "elevenlabs", ms: ms() };
    const data = (await res.json()) as { text?: unknown; language_code?: unknown };
    if (typeof data.text !== "string")
      return { ok: false, why: "failed", engine: "elevenlabs", ms: ms() };
    const raw = data.text.replaceAll("\u0000", "").trim();
    return {
      ok: true,
      text: limitHeard(raw),
      raw,
      engine: "elevenlabs",
      ms: ms(),
      ...(spoken(data.language_code) && { lang: spoken(data.language_code) }),
    };
  } catch (err) {
    const aborted =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return { ok: false, why: aborted ? "timeout" : "failed", engine: "elevenlabs", ms: ms() };
  }
}

// ---------------------------------------------------------------- the backup: Groq's Whisper (Phase 6)

const trimmed = (v: string | undefined) => (typeof v === "string" ? v.trim() : "");

/** Whisper is reached with the Groq key and only on Groq's own endpoint: another base URL has no such model. */
export function whisperKey(env: Deps["env"]): string {
  const base = trimmed(env.LLM_BASE_URL) || LLM_DEFAULT_BASE_URL;
  // the first key of a comma list (llm.ts takes each key in turn for the model)
  return base.includes("groq.com") ? (trimmed(env.LLM_API_KEY).split(/[,\s]+/)[0] ?? "") : "";
}

/**
 * Lines Whisper makes up on silence or noise, in Hindi and English (it was trained on subtitled video). A heard text
 * that is only such a line is no speech.
 */
const PHANTOM =
  /^(?:thank you(?: very much)?(?: for watching)?|thanks for watching|please subscribe|like and subscribe|subtitles? by .*|transcribed by .*|amara\.org.*|bye|you|धन्यवाद|शुक्रिया|देखने के लिए धन्यवाद|सब्सक्राइब करें|और वीडियो देखने के लिए.*)[.!\s]*$/i;
export const isPhantom = (text: string): boolean => PHANTOM.test(text.trim());

async function whisper(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number,
): Promise<SttResult> {
  const started = performance.now();
  const ms = () => Math.max(1, Math.round(performance.now() - started));
  const key = whisperKey(deps.env);
  if (!key) return { ok: false, why: "auth", engine: "whisper", ms: ms() };
  const base = (trimmed(deps.env.LLM_BASE_URL) || LLM_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const f = new FormData();
  f.append("file", new Blob([audio.bytes], { type: audio.type }), audio.name);
  f.append("model", trimmed(deps.env.WHISPER_MODEL) || WHISPER_DEFAULT_MODEL);
  f.append("language", audio.lang ?? "hi");
  f.append("temperature", "0");
  f.append("response_format", "verbose_json");
  // The shop's names, as Whisper's prompt: it spells them as given.
  const names = [...new Set(keyterms.map((t) => t.trim()).filter(Boolean))].slice(0, 30);
  if (names.length > 0) f.append("prompt", names.join(", "));
  try {
    const res = await deps.fetch(`${base}/audio/transcriptions`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      body: f,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, why: whyOf(res.status), engine: "whisper", ms: ms() };
    const data = (await res.json()) as {
      text?: unknown;
      segments?: { no_speech_prob?: unknown }[];
    };
    if (typeof data.text !== "string")
      return { ok: false, why: "failed", engine: "whisper", ms: ms() };
    const raw = data.text.replaceAll("\u0000", "").trim();
    // Every segment judged "probably no speech", or only a made-up line: nothing was said.
    const quiet =
      Array.isArray(data.segments) &&
      data.segments.length > 0 &&
      data.segments.every((s) => typeof s.no_speech_prob === "number" && s.no_speech_prob > 0.6);
    const empty = quiet || isPhantom(raw);
    return {
      ok: true,
      text: empty ? "" : limitHeard(raw),
      raw: empty ? "" : raw,
      engine: "whisper",
      ms: ms(),
    };
  } catch (err) {
    const aborted =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return { ok: false, why: aborted ? "timeout" : "failed", engine: "whisper", ms: ms() };
  }
}

/** Whether an engine has its key. */
export function sttKeyed(env: Deps["env"], engine: Engine): boolean {
  if (engine === "whisper") return whisperKey(env) !== "";
  return trimmed(engine === "sarvam" ? env.SARVAM_API_KEY : env.ELEVENLABS_API_KEY) !== "";
}

/** All engines together get this long; each gets the shorter of its own timeout and what is left. */
export const STT_TOTAL_MS = 8000;

/**
 * The speech call: Sarvam and ElevenLabs in STT_PROVIDER_ORDER (Sarvam first by default), then Groq's Whisper,
 * each skipped when it has no key or is switched off. A recording too short to hold speech is "heard" as empty with
 * no call. When all fail, the first failure is the answer. The whole call is bounded by `totalMs`; every call made
 * is in `attempts` ({ engine, why, ms }, why "ok" for the one that heard), for the route's log. When an engine
 * failed or timed out and another one was available to try, the failed ones are skipped for a while, whether or not
 * a later one heard; when every one failed, only slow, limited or refused ones are skipped, never a plain failure and never the last one tried, so speech stays on.
 * The timeout runs on real time, not on the test clock, which is why it is a parameter. Never throws.
 */
export async function transcribe(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number = STT_TIMEOUT_MS,
  totalMs: number = STT_TOTAL_MS,
): Promise<Transcribed> {
  if (audio.bytes.length < MIN_AUDIO_BYTES)
    return { ok: true, text: "", raw: "", engine: "sarvam", ms: 1, attempts: [] };
  const engines: Engine[] = [...providerOrder(deps.env.STT_PROVIDER_ORDER, STT_ORDER), "whisper"];
  const usable = engines.filter((e) => sttKeyed(deps.env, e) && !isOff(deps, e));
  const started = performance.now();
  const attempts: SttAttempt[] = [];
  const failed: FailedStt[] = [];
  const coolFailed = () => {
    for (const f of failed)
      switchOff(
        deps,
        f.engine,
        f.why === "payment" || f.why === "auth" ? PROVIDER_OFF_MS : MODEL_COOL_MS,
      );
  };
  for (const engine of usable) {
    const left = Math.round(totalMs - (performance.now() - started));
    if (left <= 0) break;
    const own = Math.min(timeoutMs, left);
    const r =
      engine === "sarvam"
        ? await sarvam(audio, keyterms, deps, own)
        : engine === "elevenlabs"
          ? await elevenlabs(audio, keyterms, deps, own)
          : await whisper(audio, keyterms, deps, Math.min(own, WHISPER_TIMEOUT_MS));
    attempts.push({ engine, why: r.ok ? "ok" : r.why, ms: r.ms });
    if (r.ok) {
      // An engine failed and a later one heard: skip the failed one (ten minutes after a refused key, a short while
      // after a timeout or an error), so each sentence does not wait for it to fail again.
      coolFailed();
      return { ...r, attempts };
    }
    // A refused key after the first is skipped for a while (the route does the first one's).
    if (failed.length > 0 && (r.why === "payment" || r.why === "auth")) switchOff(deps, engine);
    failed.push(r);
  }
  // Every engine tried failed (or the budget ran out). Cool only the ones that were slow, limited or refused, never
  // a plain failure (a bad clip would switch the mic off for everyone), and never the last one tried, so speech stays on.
  for (const f of failed.slice(0, -1))
    if (f.why !== "failed")
      switchOff(
        deps,
        f.engine,
        f.why === "payment" || f.why === "auth" ? PROVIDER_OFF_MS : MODEL_COOL_MS,
      );
  const first = failed[0];
  if (first) return { ...first, attempts };
  return { ok: false, why: "auth", engine: "sarvam", ms: 1, attempts };
}
