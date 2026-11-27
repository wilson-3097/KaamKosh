// The speech call: Sarvam saaras:v4 (design 2). The field names are from Sarvam's documentation of 27 Nov and stay
// unconfirmed until phone tests T1 and T4. The key is read from `deps.env` at call time and is never logged.
import type { Deps } from "./app.ts";
import {
  MAX_TEXT_CHARS,
  STT_LANGUAGE,
  STT_MAX_KEYTERMS,
  STT_MODE,
  STT_MODEL,
  STT_TIMEOUT_MS,
  STT_URL,
} from "./config.ts";

/** A recording as the routes read it from the form. */
export type Audio = { bytes: Uint8Array; type: string; name: string };

export type SttResult =
  | { ok: true; text: string; ms: number }
  | { ok: false; why: "timeout" | "rate_limit" | "payment" | "auth" | "failed"; ms: number };

type Why = Extract<SttResult, { ok: false }>["why"];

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
  f.append("language_code", STT_LANGUAGE);
  if (keyterms.length > 0) f.append("keyterms", JSON.stringify(keyterms));
  return f;
}

/** Never throws. The timeout runs on real time, not on the test clock, which is why it is a parameter. */
export async function transcribe(
  audio: Audio,
  keyterms: string[],
  deps: Deps,
  timeoutMs: number = STT_TIMEOUT_MS,
): Promise<SttResult> {
  const started = performance.now();
  const ms = () => Math.max(1, Math.round(performance.now() - started));
  const key = deps.env.SARVAM_API_KEY;
  if (!key) return { ok: false, why: "auth", ms: ms() };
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
    if (!res.ok) return { ok: false, why: whyOf(res.status), ms: ms() };
    const data = (await res.json()) as { transcript?: unknown };
    if (typeof data.transcript !== "string") return { ok: false, why: "failed", ms: ms() };
    // Heard text is held to what typed text may be: no NUL byte (Postgres refuses it), at most 300 code points.
    const text = Array.from(data.transcript.replaceAll("\u0000", "").trim())
      .slice(0, MAX_TEXT_CHARS)
      .join("")
      .trim();
    return { ok: true, text, ms: ms() };
  } catch (err) {
    const aborted =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return { ok: false, why: aborted ? "timeout" : "failed", ms: ms() };
  }
}
