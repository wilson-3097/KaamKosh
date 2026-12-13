// A MediaRecorder engine: records one short mono clip for the server's speech path.
import { sharedAudioContext } from "@/speech/earcon.ts";
import { deferred, SpeechError } from "@/speech/errors.js";

const BITS_PER_SECOND = 24000;
// Levels are read on a timer (a hidden tab pauses animation frames, not timers).
const TICK_MS = 40;
// Speech and quiet are judged against the room: the noise floor is measured over the first 300 ms.
const CALIBRATE_MS = 300;
const FLOOR_MAX = 0.25; // a person already talking while it is measured must not raise the bar out of reach
const SPEECH_TICKS = 3; // about 120 ms clearly above the floor counts as speech
// Auto-stop: once speech was heard, this much quiet ends the clip, as a person would stop listening.
const QUIET_MS = 2000;
// No speech at all this long after the start: the turn ends as "not heard".
const NOT_HEARD_MS = 7000;
// MediaRecorder.stop() should deliver at once; if not, the clip is built from the chunks so far.
const STOP_WATCHDOG_MS = 2000;
const CLIP_TICKS = 3; // this many ticks with a sample at the very edge count as a clipped clip
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/mp4"];

/** The level above which a sound is speech, for a room whose noise floor is `floor` (the meter's 0..1 scale). */
export function speechLevel(floor) {
  return Math.max(0.04, floor * 2 + 0.02);
}

/** The level below which the room is quiet again. Always under speechLevel, so a level in between is a pause. */
export function quietLevel(floor) {
  return Math.max(0.03, floor * 1.4 + 0.012);
}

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
 * @param {(stream: MediaStream) => void} [options.onStream] called once, right after onStart, with the
 *   microphone stream, so live text can listen to the same stream. The recorder still owns and stops its tracks.
 * @param {(level: number) => void} [options.onLevel] the loudness now, 0..1, about 25 times a second
 * @param {number} [options.notHeardMs] how long with no speech ends the turn as "not heard" (default 7 s; a follow-up turn uses 6 s)
 * @param {boolean} [options.autoStop] end the turn by itself after quiet, or as "not heard" (default true)
 * @returns {{ result: Promise<{ blob: Blob, filename: string, type: string, durationMs: number, heard: boolean, clipped: boolean }>, stop: () => Promise<object>, cancel: () => void }}
 *   `result` settles after `stop()` or an auto-stop. It rejects with a SpeechError: "denied", "failed",
 *   "cancelled" or "not_heard" (7 s with no speech). The microphone is always released.
 *   `heard`: speech was detected (true when the loudness could not be read). `clipped`: the sound hit the
 *   edge of the range for a while.
 */
export function start({
  onStart,
  onStream,
  onLevel,
  autoStop = true,
  notHeardMs = NOT_HEARD_MS,
} = {}) {
  const out = deferred();
  let stream = null;
  let recorder = null;
  let audioContext = null;
  let source = null;
  let ticker = null;
  let watchdog = null;
  let cancelled = false;
  let stopAsked = false;
  let notHeard = false;
  let startedAt = 0;
  let heard = false;
  let analysing = false;
  let measured = false; // a tick read while the context was running (a suspended one reads flat)
  let clippedTicks = 0;
  let mimeUsed = "";
  const chunks = [];

  function release() {
    if (ticker !== null) clearInterval(ticker);
    ticker = null;
    if (watchdog !== null) clearTimeout(watchdog);
    watchdog = null;
    for (const track of stream?.getTracks?.() ?? []) track.stop();
    stream = null;
    source?.disconnect?.();
    source = null;
    // The shared context stays open (it was unlocked by a tap); one made here is closed.
    if (audioContext !== sharedAudioContext()) audioContext?.close?.().catch?.(() => {});
    audioContext = null;
  }

  function fail(code) {
    release();
    if (!out.settled()) out.reject(new SpeechError(code));
  }

  // The clip so far, or the reason there is none. Runs from onstop and from the watchdog; the first one wins.
  function finalize() {
    const durationMs = startedAt ? Date.now() - startedAt : 0;
    release();
    if (out.settled()) return;
    if (cancelled) {
      out.reject(new SpeechError("cancelled"));
      return;
    }
    if (notHeard) {
      out.reject(new SpeechError("not_heard"));
      return;
    }
    const { filename, type } = clipFile(recorder?.mimeType || mimeUsed);
    const blob = new Blob(chunks, { type });
    if (blob.size === 0) out.reject(new SpeechError("failed"));
    else
      out.resolve({
        blob,
        filename,
        type,
        durationMs,
        heard: analysing && measured ? heard : true,
        clipped: clippedTicks >= CLIP_TICKS,
      });
  }

  // Ask the recorder to deliver. If it never does, build the clip from what came so far.
  function requestStop() {
    stopAsked = true;
    if (!recorder || recorder.state === "inactive") {
      if (recorder) finalize();
      return;
    }
    if (watchdog === null) watchdog = setTimeout(finalize, STOP_WATCHDOG_MS);
    try {
      recorder.stop();
    } catch {
      finalize();
    }
  }

  function watchLevels() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if ((!onLevel && !autoStop) || !Context) return;
    try {
      // The page's own context first: a new one made with no tap on an iPhone stays "suspended" and reads flat.
      audioContext = sharedAudioContext() ?? new Context();
      // iPhones open a context "suspended" outside the tap itself: its levels stay flat until it is resumed.
      audioContext.resume?.().catch?.(() => {});
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const calibration = [];
      const begun = Date.now();
      let floor = null;
      let loud = 0;
      let quietSince = null;
      analysing = true;
      const read = () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        let edge = false;
        for (const sample of samples) {
          const centred = (sample - 128) / 128;
          sum += centred * centred;
          if (sample <= 1 || sample >= 254) edge = true;
        }
        const raw = Math.sqrt(sum / samples.length) * 4;
        if (audioContext?.state === "running") measured = true;
        onLevel?.(Math.min(1, raw));
        if (edge) clippedTicks += 1;
        if (!autoStop || stopAsked || cancelled) return;
        const now = Date.now();

        if (floor === null) {
          calibration.push(raw);
          if (now - begun < CALIBRATE_MS) return;
          calibration.sort((x, y) => x - y);
          // a low quantile: a word spoken during the measuring must not become the floor
          floor = Math.min(FLOOR_MAX, calibration[Math.floor(calibration.length * 0.25)]);
        }
        const speaking = raw >= speechLevel(floor);
        // the floor follows the room down slowly (a fan switched off), never up: soft talking must not raise it,
        // and one gated tick from a noise suppressor must not collapse it
        if (!speaking && raw < floor) floor = floor * 0.95 + raw * 0.05;

        loud = speaking ? loud + 1 : 0;
        if (loud >= SPEECH_TICKS) heard = true;
        if (heard && raw < quietLevel(floor)) {
          quietSince ??= now;
          if (now - quietSince >= QUIET_MS) {
            requestStop();
            return;
          }
        } else quietSince = null;

        // A suspended context reads flat: that says nothing about the room, so it is not "not heard".
        if (!heard && now - startedAt >= notHeardMs && audioContext?.state !== "suspended") {
          notHeard = true;
          requestStop();
        }
      };
      ticker = setInterval(read, TICK_MS);
    } catch {
      analysing = false;
      // No levels: the recording itself still works.
    }
  }

  async function open() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        // Gain control off: it turns up a quiet, far voice until it is as loud as the speaker's. Voice isolation, where
        // the browser has it, keeps the nearest voice. Both are preferences: a browser without them ignores them.
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          voiceIsolation: true,
        },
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
      mimeUsed = mimeType;
      recorder = new window.MediaRecorder(stream, {
        audioBitsPerSecond: BITS_PER_SECOND,
        ...(mimeType ? { mimeType } : {}),
      });
      recorder.ondataavailable = (event) => {
        if (event.data?.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => fail("failed");
      recorder.onstop = finalize;
      // a timeslice, so the stop watchdog has chunks to build a clip from
      recorder.start(1000);
      startedAt = Date.now();
      watchLevels();
      onStart?.();
    } catch {
      fail("failed");
      return;
    }
    try {
      onStream?.(stream);
    } catch {
      // Live text is an extra: the recording goes on.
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
      if (out.settled()) return out.promise;
      requestStop();
      return out.promise;
    },
    /** Throw the clip away and release the microphone. */
    cancel() {
      if (out.settled()) return;
      cancelled = true;
      if (recorder && recorder.state !== "inactive") {
        if (watchdog === null) watchdog = setTimeout(finalize, STOP_WATCHDOG_MS);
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
