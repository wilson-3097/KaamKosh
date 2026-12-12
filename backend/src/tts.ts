// Text to speech for the app's spoken lines (Chrome's own voice is silent on some Macs). Sarvam's bulbul and
// ElevenLabs in TTS_PROVIDER_ORDER (ElevenLabs first by default): the next is tried when one has no key or fails. Keys are read from `deps.env` at call time and never logged.
import type { Deps } from "./app.ts";
import { providerOrder, SPEECH_LANGS, type SpeechLang, TTS_ORDER } from "./config.ts";

// Sarvam: checked against docs.sarvam.ai (text-to-speech) on 8 Dec 2026. The answer is JSON with base64 audio.
export const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";
export const SARVAM_TTS_MODEL = "bulbul:v3";
export const SARVAM_TTS_SPEAKER = "shubh"; // bulbul:v3's default voice; it speaks all five languages
// ElevenLabs: checked against elevenlabs.io/docs (text-to-speech convert) on 8 Dec 2026; untested with a real key.
export const ELEVEN_TTS_URL = "https://api.elevenlabs.io/v1/text-to-speech";
export const ELEVEN_MODEL = "eleven_flash_v2_5"; // its fastest and cheapest; ELEVENLABS_TTS_MODEL overrides
export const ELEVEN_DEFAULT_VOICE = "0muxiGNHAVvmM1qWRtyV"; // Indian English male voice chosen by Wilson; ELEVENLABS_VOICE_ID overrides
export const TTS_MAX_CHARS = 400;
// One deadline for the whole line, under the app's 6 s wait. The backup provider starts when the first has not
// answered after TTS_HEDGE_MS (or at once when it fails), so a slow first one no longer eats the backup's time.
export const TTS_TIMEOUT_MS = 4500;
export const TTS_HEDGE_MS = 1500;

export type TtsProvider = (typeof TTS_ORDER)[number];
/** The languages each provider speaks: one without the line's language is skipped. ElevenLabs' flash and
 * multilingual_v2 models have no Kannada or Bengali (elevenlabs.io/docs/overview/models, 8 Dec 2026). */
export const TTS_LANGS: Record<TtsProvider, readonly SpeechLang[]> = {
  sarvam: ["en", "hi", "kn", "bn", "ta"],
  elevenlabs: ["en", "hi", "ta"],
};
export type TtsAudio = { bytes: Uint8Array; type: string; provider: TtsProvider };
export type TtsResult = TtsAudio | { error: "no_provider" | "failed" };

const trimmed = (v: string | undefined) => (typeof v === "string" ? v.trim() : "");

// Money said aloud: "₹500", "Rs 500", "Rs. 1,500", "INR 500", "500 Rs" are read "500 rupees" (Hindi "500 rupaye", or
// "500 रुपये" in a Devanagari line), never the letters "R S". The screen keeps its ₹; only the spoken copy changes.
// kn, bn, ta words are drafts for a native speaker.
const MONEY_WORD: Record<SpeechLang, { one: string; many: string; to: string; minus: string }> = {
  en: { one: "rupee", many: "rupees", to: "to", minus: "minus" },
  hi: { one: "rupaya", many: "rupaye", to: "se", minus: "minus" },
  kn: { one: "ರೂಪಾಯಿ", many: "ರೂಪಾಯಿ", to: "ರಿಂದ", minus: "ಮೈನಸ್" },
  bn: { one: "টাকা", many: "টাকা", to: "থেকে", minus: "মাইনাস" },
  ta: { one: "ரூபாய்", many: "ரூபாய்", to: "முதல்", minus: "மைனஸ்" },
};
const HI_DEVA = { one: "रुपया", many: "रुपये", to: "से", minus: "माइनस" };
// "1,500" and the Indian "1,50,000" are one number; a comma before a space ("₹500, complete") is not part of it
const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const SIGN = "[-\u2212]";
const DASH = String.raw`\s?[-\u2013\u2014]\s?`;
// "Rs" or "INR" as a word of its own: never the end of "Mrs" or "hours"
const CODE = String.raw`(?<![\p{L}\p{N}])(?:rs|inr)(?![\p{L}])`;
// a money word already said after the figure is not said twice ("Rs 500 rupaye")
const SAID = String.raw`(?:\s*(?:rupees?|rupaye|rupaya|rupay|rupiya|रुपये|रुपए|रुपया|ರೂಪಾಯಿ|টাকা|ரூபாய்)(?![\p{L}\p{M}]))?`;
const BEFORE = new RegExp(
  `(${SIGN})?(?:₹|${CODE}\\.?)\\s?(${SIGN})?(${NUM})(?:${DASH}(?:(?:₹|${CODE}\\.?)\\s?)?(${NUM}))?${SAID}`,
  "giu",
);
// the code after the figure keeps a full stop after it: that is the sentence's own
const AFTER = new RegExp(
  `(${SIGN})?(?<![\\d,.])(${NUM})(?:${DASH}(${NUM}))?\\s?(?:₹|${CODE})`,
  "giu",
);

/** The line as a voice should say it: every money figure with its money word in the line's language. */
export function spokenMoney(text: string, lang: SpeechLang): string {
  const w = lang === "hi" && /\p{Script=Devanagari}/u.test(text) ? HI_DEVA : MONEY_WORD[lang];
  const say = (neg: boolean, a: string, b: string | undefined) => {
    const [x, y] = [a, b].map((n) => n?.replace(/,/g, ""));
    const figure = y ? `${x} ${w.to} ${y}` : x;
    return `${neg ? `${w.minus} ` : ""}${figure} ${!y && x === "1" ? w.one : w.many}`;
  };
  return text
    .replace(BEFORE, (_m, s1, s2, a, b) => say(!!(s1 || s2), a, b))
    .replace(AFTER, (_m, s, a, b) => say(!!s, a, b));
}

/** Sarvam. Null on any failure (no key, refusal, quota, timeout, a body without audio). */
async function sarvam(
  text: string,
  lang: SpeechLang,
  deps: Deps,
  signal: AbortSignal,
): Promise<TtsAudio | null> {
  const key = trimmed(deps.env.SARVAM_API_KEY);
  if (!key) return null;
  try {
    const res = await deps.fetch(SARVAM_TTS_URL, {
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: SPEECH_LANGS[lang],
        model: SARVAM_TTS_MODEL,
        speaker: SARVAM_TTS_SPEAKER,
        output_audio_codec: "mp3",
      }),
      signal,
    });
    if (!res.ok) {
      console.warn(`[tts] sarvam answered ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { audios?: unknown };
    const first = Array.isArray(data.audios) ? data.audios[0] : undefined;
    if (typeof first !== "string" || first === "") return null;
    return {
      bytes: new Uint8Array(Buffer.from(first, "base64")),
      type: "audio/mpeg",
      provider: "sarvam",
    };
  } catch (err) {
    if (signal.aborted && !isDeadline(signal)) return null; // the loser of the hedge: not a failure
    console.warn(`[tts] sarvam failed: ${err instanceof Error ? err.name : "error"}`);
    return null;
  }
}

/** ElevenLabs. Null on any failure. The answer is the mp3 itself. */
async function eleven(text: string, deps: Deps, signal: AbortSignal): Promise<TtsAudio | null> {
  const key = trimmed(deps.env.ELEVENLABS_API_KEY);
  if (!key) return null;
  const voice = encodeURIComponent(trimmed(deps.env.ELEVENLABS_VOICE_ID) || ELEVEN_DEFAULT_VOICE);
  try {
    const res = await deps.fetch(`${ELEVEN_TTS_URL}/${voice}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      // no language_code: the model reads the language from the text
      body: JSON.stringify({
        text,
        model_id: trimmed(deps.env.ELEVENLABS_TTS_MODEL) || ELEVEN_MODEL,
      }),
      signal,
    });
    if (!res.ok) {
      console.warn(`[tts] elevenlabs answered ${res.status}`);
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 0 ? { bytes, type: "audio/mpeg", provider: "elevenlabs" } : null;
  } catch (err) {
    if (signal.aborted && !isDeadline(signal)) return null;
    console.warn(`[tts] elevenlabs failed: ${err instanceof Error ? err.name : "error"}`);
    return null;
  }
}

const keyOf = (env: Deps["env"], p: TtsProvider) =>
  trimmed(p === "sarvam" ? env.SARVAM_API_KEY : env.ELEVENLABS_API_KEY);

/** Aborted by the total deadline (a real failure, worth a log line), not by the hedge's winner. */
const isDeadline = (signal: AbortSignal) =>
  signal.reason instanceof Error && signal.reason.name === "TimeoutError";

/**
 * The spoken line from the providers in order, within one deadline of `totalMs` for the whole call. The next
 * provider starts at once when one fails (402, 429, 5xx, no audio), or when it has not answered after `hedgeMs`;
 * the first success wins and the other call is aborted. `onCall` is told of each provider call as it starts (for
 * metering: a hedged line is two calls). `no_provider`: no provider with a key speaks this language. `failed`:
 * every one tried failed, or the deadline passed. Never throws.
 */
export async function synthesize(
  text: string,
  lang: SpeechLang,
  deps: Deps,
  totalMs: number = TTS_TIMEOUT_MS,
  opts: { hedgeMs?: number; onCall?: (provider: TtsProvider) => void } = {},
): Promise<TtsResult> {
  const usable = providerOrder(deps.env.TTS_PROVIDER_ORDER, TTS_ORDER).filter(
    (p) => keyOf(deps.env, p) && TTS_LANGS[p].includes(lang),
  );
  if (usable.length === 0) return { error: "no_provider" };
  text = spokenMoney(text, lang);
  const hedgeMs = opts.hedgeMs ?? TTS_HEDGE_MS;
  const deadline = AbortSignal.timeout(totalMs);
  return new Promise<TtsResult>((resolve) => {
    const running: AbortController[] = [];
    let next = 0;
    let pending = 0;
    let done = false;
    let hedge: ReturnType<typeof setTimeout> | undefined;
    const finish = (r: TtsResult) => {
      if (done) return;
      done = true;
      clearTimeout(hedge);
      deadline.removeEventListener("abort", onDeadline);
      for (const c of running) c.abort();
      resolve(r);
    };
    const onDeadline = () => finish({ error: "failed" });
    const start = () => {
      clearTimeout(hedge);
      if (done || next >= usable.length) return;
      const p = usable[next++] as TtsProvider;
      const ctl = new AbortController();
      running.push(ctl);
      const signal = AbortSignal.any([ctl.signal, deadline]);
      pending++;
      opts.onCall?.(p);
      const call = p === "sarvam" ? sarvam(text, lang, deps, signal) : eleven(text, deps, signal);
      call
        .catch(() => null)
        .then((made) => {
          pending--;
          if (made) finish(made);
          else if (next < usable.length) start();
          else if (pending === 0) finish({ error: "failed" });
        });
      if (next < usable.length) hedge = setTimeout(start, hedgeMs);
    };
    deadline.addEventListener("abort", onDeadline);
    start();
  });
}

/** A small LRU of spoken lines by language and text: a repeated line (the wake prompt) costs one call per run. */
export function ttsCache(cap = 200) {
  const lines = new Map<string, TtsAudio>();
  return {
    get(key: string): TtsAudio | undefined {
      const hit = lines.get(key);
      if (hit) {
        lines.delete(key); // to the newest end
        lines.set(key, hit);
      }
      return hit;
    },
    set(key: string, audio: TtsAudio): void {
      lines.delete(key);
      lines.set(key, audio);
      if (lines.size > cap) lines.delete(lines.keys().next().value as string);
    },
    get size() {
      return lines.size;
    },
  };
}
