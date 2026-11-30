// The Ask box's mic: what is said becomes text in the box, never a question sent by itself (owner's call, 30 Nov).
// The browser's own recogniser streams the words as they come; without one, the recording is written out by the
// server's speech service when the person stops.
import { api } from "@/api";
import { hasRecognition } from "@/speech/capabilities.js";
import { SpeechError } from "@/speech/errors.js";
import { start as startRecognition } from "@/speech/recognition.js";
import { start as startRecorder } from "@/speech/recorder.js";

/**
 * Start dictating. `kind`: pickEngine()'s answer ("recorder" | "recognition").
 * @param {{ kind: "recorder" | "recognition", onPartial?: (text: string) => void }} options
 * @returns {{ result: Promise<string>, stop: () => void, cancel: () => void }} `result` is the words heard; it
 *   rejects with the engine's SpeechError ("not_heard", "denied", "cancelled", ...).
 */
export function dictate({ kind, onPartial }) {
  if (kind === "recognition" || hasRecognition()) {
    const handle = startRecognition({ lang: "hi-IN", onPartial });
    return {
      result: handle.result.then((r) => String(r?.text ?? "").trim()),
      stop: () => handle.stop().catch(() => {}),
      cancel: () => handle.cancel(),
    };
  }
  const handle = startRecorder({});
  return {
    result: handle.result.then(async (clip) => {
      const audio =
        typeof File === "function"
          ? new File([clip.blob], clip.filename, { type: clip.type })
          : clip.blob;
      const { text } = await api.transcribe({ audio });
      if (!text.trim()) throw new SpeechError("not_heard");
      return text.trim();
    }),
    stop: () => handle.stop().catch(() => {}),
    cancel: () => handle.cancel(),
  };
}
