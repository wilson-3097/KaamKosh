// A MediaRecorder engine: records one short mono clip for the server's speech path.
import { deferred, SpeechError } from "@/speech/errors.js";

const BITS_PER_SECOND = 24000;
// Auto-stop: once speech was heard, this much quiet ends the clip, as a person would stop listening.
const SPEECH_LEVEL = 0.12;
const QUIET_LEVEL = 0.05;
const SPEECH_FRAMES = 4; // about 70 ms above SPEECH_LEVEL counts as speech
const QUIET_MS = 1600;
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/mp4"];

function pickMime() {
  const supports = window.MediaRecorder?.isTypeSupported;
  if (typeof supports !== "function") return "";
  return MIME_CHOICES.find((type) => window.MediaRecorder.isTypeSupported(type)) ?? "";
}

/**
 * The file name and plain type the API expects for a recorded clip.
 * @param {string} mime as the recorder reports it, such as "audio/webm;codecs=opus"
 * @returns {{ filename: string, type: string }}
 */
export function clipFile(mime) {
  const base = String(mime || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac")) {
    return { filename: "speech.m4a", type: "audio/mp4" };
  }
  if (base.includes("wav")) return { filename: "speech.wav", type: "audio/wav" };
  return { filename: "speech.webm", type: "audio/webm" };
}

/**
 * Start recording.
 * @param {object} [options]
 * @param {() => void} [options.onStart] called once the microphone is open and recording
 * @param {(level: number) => void} [options.onLevel] the loudness now, 0..1, about once a frame
 * @returns {{ result: Promise<{ blob: Blob, filename: string, type: string }>, stop: () => Promise<{ blob: Blob, filename: string, type: string }>, cancel: () => void }}
 *   `result` settles after `stop()`. It rejects with a SpeechError: "denied", "failed" or "cancelled".
 *   The microphone is always released.
 */
export function start({ onStart, onLevel, autoStop = true } = {}) {
  const out = deferred();
  let stream = null;
  let recorder = null;
  let audioContext = null;
  let frame = null;
  let cancelled = false;
  let stopAsked = false;
  const chunks = [];

  function release() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    for (const track of stream?.getTracks?.() ?? []) track.stop();
    stream = null;
    audioContext?.close?.().catch?.(() => {});
    audioContext = null;
  }

  function fail(code) {
    release();
    if (!out.settled()) out.reject(new SpeechError(code));
  }

  function watchLevels() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if ((!onLevel && !autoStop) || !Context) return;
    try {
      audioContext = new Context();
      // iPhones open a context "suspended" outside the tap itself: its levels stay flat until it is resumed.
      audioContext.resume?.().catch?.(() => {});
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      let loud = 0;
      let heard = false;
      let quietSince = null;
      const read = () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) {
          const centred = (sample - 128) / 128;
          sum += centred * centred;
        }
        const level = Math.min(1, Math.sqrt(sum / samples.length) * 4);
        onLevel?.(level);
        if (autoStop && !stopAsked && !cancelled) {
          loud = level >= SPEECH_LEVEL ? loud + 1 : 0;
          if (loud >= SPEECH_FRAMES) heard = true;
          if (heard && level < QUIET_LEVEL) {
            quietSince ??= Date.now();
            if (Date.now() - quietSince >= QUIET_MS) {
              stopAsked = true;
              if (recorder && recorder.state !== "inactive") recorder.stop();
              return;
            }
          } else quietSince = null;
        }
        frame = requestAnimationFrame(read);
      };
      frame = requestAnimationFrame(read);
    } catch {
      // No levels: the recording itself still works.
    }
  }

  async function open() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
    } catch (error) {
      const blocked = error?.name === "NotAllowedError" || error?.name === "SecurityError";
      fail(blocked ? "denied" : "failed");
      return;
    }
    if (cancelled || stopAsked) {
      fail(cancelled ? "cancelled" : "failed");
      return;
    }
    try {
      const mimeType = pickMime();
      recorder = new window.MediaRecorder(stream, {
        audioBitsPerSecond: BITS_PER_SECOND,
        ...(mimeType ? { mimeType } : {}),
      });
      recorder.ondataavailable = (event) => {
        if (event.data?.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => fail("failed");
      recorder.onstop = () => {
        const mime = recorder.mimeType || mimeType;
        release();
        if (out.settled()) return;
        if (cancelled) {
          out.reject(new SpeechError("cancelled"));
          return;
        }
        const { filename, type } = clipFile(mime);
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) out.reject(new SpeechError("failed"));
        else out.resolve({ blob, filename, type });
      };
      recorder.start();
      watchLevels();
      onStart?.();
    } catch {
      fail("failed");
    }
  }

  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    out.reject(new SpeechError("failed"));
  } else {
    open();
  }

  return {
    result: out.promise,
    /** Finish: the clip recorded so far is the result. */
    stop() {
      stopAsked = true;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      return out.promise;
    },
    /** Throw the clip away and release the microphone. */
    cancel() {
      if (out.settled()) return;
      cancelled = true;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          fail("cancelled");
        }
      } else if (stream) {
        fail("cancelled");
      }
      // With no stream yet, open() releases it and rejects as soon as the browser hands it over.
    },
  };
}
