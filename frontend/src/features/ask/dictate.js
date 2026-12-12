// The Ask box's mic: what is said becomes text in the box, never a question sent by itself (owner's call, 30 Nov).
// The browser's own recogniser streams the words as they come; without one, the recording is written out by the
// server's speech service when the person stops.
import { api } from "@/api";
import { holdMic } from "@/features/voice/micHold.js";
import { hasRecognition } from "@/speech/capabilities.js";
import { SpeechError } from "@/speech/errors.js";
import { start as startRecognition } from "@/speech/recognition.js";
import { start as startRecorder } from "@/speech/recorder.js";

/**
 * Start dictating. `kind`: pickEngine()'s answer ("recorder" | "recognition").
 * @param {{ kind: "recorder" | "recognition", lang?: string, onPartial?: (text: string) => void }} options
 *   `lang`: the screen's language ("en", "hi", ...); the recogniser listens in it, so English said on an English
 *   screen is written in English.
 * @returns {{ result: Promise<string>, stop: () => void, cancel: () => void }} `result` is the words heard; it
 *   rejects with the engine's SpeechError ("not_heard", "denied", "cancelled", ...).
 */
export function dictate({ kind, lang = "hi", onPartial }) {
  if (kind === "recognition" || hasRecognition()) {
    // The hands-free listener stands aside while this box has the microphone.
    const release = holdMic();
    let handle;
    try {
      handle = startRecognition({ lang: `${lang}-IN`, onPartial });
    } catch (error) {
      release();
      throw error;
    }
    return {
      result: handle.result.then(
        (r) => {
          release();
          return String(r?.text ?? "").trim();
        },
        (error) => {
          release();
          throw error;
        },
      ),
      stop: () => handle.stop().catch(() => {}),
      cancel: () => {
        release();
        return handle.cancel();
      },
    };
  }
  const release = holdMic();
  let handle;
  try {
    handle = startRecorder({});
  } catch (error) {
    release();
    throw error;
  }
  return {
    result: handle.result.finally(release).then(async (clip) => {
      const audio =
        typeof File === "function"
          ? new File([clip.blob], clip.filename, { type: clip.type })
          : clip.blob;
      const { text, limited } = await api.transcribe({ audio });
      if (limited) throw new SpeechError("unsupported");
      if (!text.trim()) throw new SpeechError("not_heard");
      return text.trim();
    }),
    stop: () => handle.stop().catch(() => {}),
    cancel: () => handle.cancel(),
  };
}
