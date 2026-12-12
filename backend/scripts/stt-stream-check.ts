// A developer check of the live speech upstream: streams a WAV file (16 kHz, mono, 16-bit PCM) to Sarvam's realtime
// speech to text at real-time pace and prints every event. Reads SARVAM_API_KEY from the environment.
// Usage: npm run stt:stream:check -w backend -- clip.wav [hi|en|kn|bn|ta]
// This is a local tool reading your own test clip, so it prints the words; the app's server never does.
import { readFileSync } from "node:fs";
import { SPEECH_LANGS, type SpeechLang } from "../src/config.ts";
import { openBuiltin, openUpstream } from "../src/sttStream.ts";

const [file, langArg] = process.argv.slice(2);
const die = (m: string): never => {
  console.error(m);
  process.exit(1);
};
if (!file) die("Usage: stt-stream-check.ts <clip.wav> [hi|en|kn|bn|ta]");
if (langArg && !Object.hasOwn(SPEECH_LANGS, langArg))
  die(`Language must be one of ${Object.keys(SPEECH_LANGS).join(", ")}.`);
const key = (process.env.SARVAM_API_KEY ?? "").trim();
if (!key) die("SARVAM_API_KEY is not set (put it in .env or the environment).");

/** The PCM bytes of a WAV file, or a clear reason it is not 16 kHz mono 16-bit PCM. */
function pcmOf(wav: Buffer): Buffer {
  if (
    wav.length < 12 ||
    wav.toString("ascii", 0, 4) !== "RIFF" ||
    wav.toString("ascii", 8, 12) !== "WAVE"
  )
    return die("Not a WAV file (no RIFF/WAVE header).");
  let fmt: { tag: number; channels: number; rate: number; bits: number } | null = null;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString("ascii", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === "fmt ") {
      fmt = {
        tag: wav.readUInt16LE(body),
        channels: wav.readUInt16LE(body + 2),
        rate: wav.readUInt32LE(body + 4),
        bits: wav.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      if (!fmt) return die("The WAV has a data chunk before its fmt chunk.");
      if (fmt.tag !== 1 || fmt.channels !== 1 || fmt.rate !== 16000 || fmt.bits !== 16)
        return die(
          `The WAV must be 16 kHz mono 16-bit PCM; this one is ${fmt.rate} Hz, ${fmt.channels} channel(s), ${fmt.bits}-bit, format ${fmt.tag}. Convert it: ffmpeg -i in.wav -ar 16000 -ac 1 -c:a pcm_s16le out.wav`,
        );
      return wav.subarray(body, Math.min(body + size, wav.length));
    }
    at = body + size + (size % 2);
  }
  return die("The WAV has no data chunk.");
}

const pcm = pcmOf(readFileSync(file as string));
const FRAME = 3200; // 100 ms
const t0 = Date.now();
const line = (name: string, text = "") =>
  console.log(`${String(Date.now() - t0).padStart(6)} ms  ${name.padEnd(18)} ${text}`);

let finished: () => void = () => {};
const over = new Promise<void>((ok) => {
  finished = ok;
});
let ready: () => void = () => {};
const begun = new Promise<void>((ok) => {
  ready = ok;
});
const up = openUpstream({
  openSocket: openBuiltin,
  key,
  lang: (langArg as SpeechLang | undefined) ?? null,
  on: {
    onEvent: (m) => {
      const text = typeof m.text === "string" ? m.text : "";
      const extra = m.event === "error" ? `${String(m.code)} ${String(m.message ?? "")}` : "";
      // --raw prints every field but the audio, to see what the service really sends
      if (process.argv.includes("--raw")) line(String(m.event), JSON.stringify(m));
      else line(String(m.event), text || extra);
    },
    onReady: ready,
    onText: () => {},
    onEnd: finished,
    onError: finished,
    onClose: finished,
  },
});
await Promise.race([begun, over, new Promise((ok) => setTimeout(ok, 10_000))]);
for (let at = 0; at < pcm.length; at += FRAME) {
  up.sendAudio(pcm.subarray(at, at + FRAME));
  await new Promise((ok) => setTimeout(ok, 100));
}
up.end();
await Promise.race([over, new Promise((ok) => setTimeout(ok, 5000))]);
console.log(`\nWhole turn: ${up.turn.text()}`);
up.close();
process.exit(0);
