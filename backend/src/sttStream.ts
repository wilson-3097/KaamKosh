// The upstream client of the live speech socket: Sarvam's realtime speech to text over a WebSocket. It only relays
// audio up and turns the events back into the text of the whole turn. Nothing it produces is saved.
import { SPEECH_LANGS, type SpeechLang, STT_MODE, STT_MODEL } from "./config.ts";

export const STT_STREAM_URL = "wss://api.sarvam.ai/speech-to-text-realtime/ws";

// This unit's limits (see routes/sttStream.ts); parameters of the route so a test can shorten them.
export const STREAM_LIMITS = {
  startMs: 3000, // the browser's first message
  totalMs: 35_000, // one spoken turn
  totalBytes: 1_200_000, // about 37 s of 16 kHz 16-bit audio
  idleMs: 10_000, // no audio frame
  frameBytes: 8000, // one browser frame, 250 ms
  bufferBytes: 96_000, // audio held until the upstream is ready, 3 s
  stopWaitMs: 2000, // after "stop": the last final
};
export type StreamLimits = typeof STREAM_LIMITS;

/** The part of a WebSocket the client uses: the built-in one, or a fake in a test. */
export type SocketLike = {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: "open" | "message" | "close" | "error", fn: (ev: never) => void): void;
};
export type OpenSocket = (url: string, headers: Record<string, string>) => SocketLike;

/** The built-in WebSocket of Node 24; its second argument (headers) is an undici extension. */
export const openBuiltin: OpenSocket = (url, headers) =>
  new WebSocket(url, { headers } as never) as unknown as SocketLike;

export const OPEN = 1;

/** STT_STREAM_SILENCE_MS when it is a whole number from 100 to 2000, else 400: a bad value must not break the stream. */
export function silenceMs(raw: string | undefined): number {
  const ms = Number(raw);
  return Number.isInteger(ms) && ms >= 100 && ms <= 2000 ? ms : 400;
}

export function streamUrl(lang: SpeechLang | null): string {
  const q = new URLSearchParams({
    language_code: lang ? SPEECH_LANGS[lang] : "auto",
    model: STT_MODEL,
    mode: STT_MODE,
    stream_type: "fast",
    endpointing: "vad",
    encoding: "linear16",
    sample_rate: "16000",
    // An utterance is finished (and read by the careful model) after this much quiet: at natural clause pauses the
    // shown words become the real ones, and the last final comes sooner after the person stops. The default is 1000.
    silence_duration_ms: String(silenceMs(process.env.STT_STREAM_SILENCE_MS)),
  });
  return `${STT_STREAM_URL}?${q}`;
}

/** A partial with its immediate repeats dropped: one, two or three words said twice in a row are kept once. */
export function steady(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + 2 * n <= words.length; ) {
      const same = words.slice(i, i + n).every((w, k) => w === words[i + n + k]);
      if (same) words.splice(i + n, n);
      else i += 1;
    }
  }
  return words.join(" ");
}

/**
 * What to show for an utterance still being spoken, given what is shown and the service's newest guess. The service's
 * streaming guess is rough: about twice a second it is replayed from the first word; it can stutter; it is revised;
 * and on a long sentence it may hold only the last few words. So the view never shrinks to a replay: a replay of
 * part of what is shown is skipped, a guess that runs past the end is joined on its overlap, and a different guess
 * replaces what is shown once it is about as long. Nothing is ever added without a link (that only piled up revised
 * guesses). The final replaces it all.
 */
export function grow(shown: string, guess: string): string {
  const next = steady(guess);
  if (next === "") return shown;
  if (shown === "") return next;
  const a = shown.split(" ");
  const b = next.split(" ");
  // The guess laid over what is shown, starting at the earliest place where every shared word agrees: inside it, it
  // is a replay; running past the end, it continues.
  for (let at = 0; at < a.length; at++) {
    const shared = Math.min(a.length - at, b.length);
    const inside = b.length <= a.length - at;
    // A replay is often cut off inside its last word ("पं" for "पंखा"): that still counts as the same words.
    const agrees = a
      .slice(at, at + shared)
      .every(
        (w, i) => w === b[i] || (inside && i === b.length - 1 && w.startsWith(b[i] as string)),
      );
    if (!agrees) continue;
    return inside ? shown : steady([...a.slice(0, at), ...b].join(" "));
  }
  // A different guess. From the same first word it is a revision: taken once it is about as long as what is shown,
  // so the line does not jump back to one word. With another first word it may be only the tail of a long sentence:
  // taken only when it is at least as long, so a short tail does not wipe out the head.
  return b.length >= (a[0] === b[0] ? a.length - 1 : a.length) ? next : shown;
}

type Said = { text: string; final: boolean };

export class Turn {
  private said = new Map<number, Said>();
  /** Whether what is shown changed. Only the view: the final text is taken as it comes. */
  setPartial(idx: number, text: string): boolean {
    const now = this.said.get(idx);
    if (now?.final) return false;
    const next = grow(now?.text ?? "", text);
    if (next === (now?.text ?? "")) return false;
    this.said.set(idx, { text: next, final: false });
    return true;
  }
  setFinal(idx: number, text: string): void {
    this.said.set(idx, { text, final: true });
  }
  get utterances(): number {
    return [...this.said.values()].filter((u) => u.final).length;
  }
  /** Each utterance in order: its final once it has one, until then the words shown for it. */
  text(): string {
    return [...this.said.entries()]
      .sort((x, y) => x[0] - y[0])
      .map((e) => e[1].text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }
}

export type UpstreamHandlers = {
  onReady(): void;
  onText(kind: "partial" | "final", text: string): void;
  onEnd(): void; // session.end
  onError(): void; // an upstream error event
  onClose(): void;
  /** Every event as it came, for the developer check. */
  onEvent?(m: Record<string, unknown>): void;
};

export type Upstream = {
  turn: Turn;
  sendAudio(pcm: Uint8Array): void;
  end(): void;
  close(): void;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function openUpstream(o: {
  openSocket: OpenSocket;
  key: string;
  lang: SpeechLang | null;
  on: UpstreamHandlers;
}): Upstream {
  const turn = new Turn();
  const ws = o.openSocket(streamUrl(o.lang), { "api-subscription-key": o.key });
  let closed = false;
  const send = (m: object) => {
    if (ws.readyState === OPEN) ws.send(JSON.stringify(m));
  };
  ws.addEventListener("message", ((ev: { data: unknown }) => {
    if (closed || typeof ev.data !== "string") return;
    let m: unknown;
    try {
      m = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (!isObj(m)) return;
    o.on.onEvent?.(m);
    const idx = typeof m.utterance_idx === "number" ? m.utterance_idx : 0;
    switch (m.event) {
      case "session.begin":
        o.on.onReady();
        break;
      case "transcript.partial":
        if (typeof m.text === "string") {
          if (turn.setPartial(idx, m.text)) o.on.onText("partial", turn.text());
        }
        break;
      case "transcript.final":
        if (typeof m.text === "string") {
          turn.setFinal(idx, m.text);
          o.on.onText("final", turn.text());
        }
        break;
      case "session.end":
        o.on.onEnd();
        break;
      case "error":
        // chunk_too_large and invalid_config leave the session open.
        if (m.is_fatal !== false) o.on.onError();
        break;
    }
  }) as never);
  ws.addEventListener("close", (() => {
    if (closed) return;
    closed = true;
    o.on.onClose();
  }) as never);
  ws.addEventListener("error", (() => {
    // A failed connection also fires close; this keeps an unhandled error event quiet.
  }) as never);
  return {
    turn,
    sendAudio: (pcm) => send({ event: "audio_input", audio: Buffer.from(pcm).toString("base64") }),
    end: () => send({ event: "end" }),
    close: () => {
      if (closed) return;
      closed = true;
      try {
        ws.close(1000);
      } catch {
        // already gone
      }
    },
  };
}
