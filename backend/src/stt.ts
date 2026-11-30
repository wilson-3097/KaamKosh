// The speech call: Sarvam saaras:v4 (design 2). The field names are from Sarvam's documentation of 27 Nov and stay
// unconfirmed until phone tests T1 and T4. The key is read from `deps.env` at call time and is never logged.
import type { Deps } from "./app.ts";
import {
  LLM_DEFAULT_BASE_URL,
  MAX_TEXT_CHARS,
  MIN_AUDIO_BYTES,
  MODEL_COOL_MS,
  PROVIDER_OFF_MS,
  SPEECH_LANGS,
  type SpeechLang,
  STT_LANGUAGE,
  STT_MAX_KEYTERMS,
  STT_MODE,
  STT_MODEL,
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
export type Engine = "sarvam" | "whisper";
export type SttResult =
  | { ok: true; text: string; raw: string; engine: Engine; ms: number; lang?: SpeechLang }
  | {
      ok: false;
      why: "timeout" | "rate_limit" | "payment" | "auth" | "failed";
      engine: Engine;
      ms: number;
    };

type Why = Extract<SttResult, { ok: false }>["why"];

/** Sarvam's "hi-IN" as our "hi", when it is one of the five we speak. */
function spoken(code: unknown): SpeechLang | undefined {
  const lang = typeof code === "string" ? code.slice(0, 2).toLowerCase() : "";
  return lang in SPEECH_LANGS ? (lang as SpeechLang) : undefined;
}

function whyOf(status: number): Why {
  if (status === 429) return "rate_limit";
  if (status === 402) return "payment";
  if (status === 401 || status === 403) return "auth";
  return "failed";
}

function form(audio: Audio, keyterms: string[]): FormData {
  const f = new FormData();
  f.append("file", new Blob([audio.bytes], { type: audio.type }), audio.name);
  f.append("model", STT_MODEL);
  f.append("mode", STT_MODE);
  // No language asked for: Sarvam hears whichever one was spoken ("unknown" is its auto-detect).
  f.append("language_code", audio.lang ? (SPEECH_LANGS[audio.lang] ?? STT_LANGUAGE) : "unknown");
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

  const send = (withTerms: string[]) =>
    deps.fetch(STT_URL, {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form(audio, withTerms),
      signal,
    });
  try {
    let res = await send(terms);
    // shortcut: if the field format of key terms is wrong, Sarvam answers 400 or 422. Try once without them
    // so speech still works; T1 and T4 settle the format.
    if ((res.status === 400 || res.status === 422) && terms.length > 0) res = await send([]);
    if (!res.ok) return { ok: false, why: whyOf(res.status), engine: "sarvam", ms: ms() };
    const data = (await res.json()) as { transcript?: unknown; language_code?: unknown };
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

/**
 * The speech call: Sarvam first, Groq's Whisper when Sarvam is switched off, absent or fails. A recording too short
 * to hold speech is "heard" as empty with no call. When both fail, the first failure is the answer.
 * The timeout runs on real time, not on the test clock, which is why it is a parameter. Never throws.
 */
export async function transcribe(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number = STT_TIMEOUT_MS,
): Promise<SttResult> {
  if (audio.bytes.length < MIN_AUDIO_BYTES)
    return { ok: true, text: "", raw: "", engine: "sarvam", ms: 1 };
  let first: SttResult | null = null;
  if (trimmed(deps.env.SARVAM_API_KEY) && !isOff(deps, "sarvam")) {
    first = await sarvam(audio, keyterms, deps, timeoutMs);
    if (first.ok) return first;
  }
  if (whisperKey(deps.env) && !isOff(deps, "whisper")) {
    const second = await whisper(audio, keyterms, deps, Math.min(timeoutMs, WHISPER_TIMEOUT_MS));
    // Sarvam failed and Whisper heard: skip Sarvam (ten minutes after a refused key, a short while after a timeout
    // or an error), so each sentence does not wait for it to fail again.
    if (second.ok && first && !first.ok)
      switchOff(
        deps,
        "sarvam",
        first.why === "payment" || first.why === "auth" ? PROVIDER_OFF_MS : MODEL_COOL_MS,
      );
    if (second.ok) return second;
    // A refused key is skipped for a while, as Sarvam's is (the route does that one).
    if (second.why === "payment" || second.why === "auth") switchOff(deps, "whisper");
    first ??= second;
  }
  return first ?? { ok: false, why: "auth", engine: "sarvam", ms: 1 };
}
