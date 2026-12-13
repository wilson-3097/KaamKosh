// A quiet recording kept under a read-back, so a spoken change ("nahi, 500") can be heard by the server's speech
// path and not by the browser's recogniser, which writes Hinglish badly ("nahi nahi" as "9 9").
//
// Nobody knows when the person will speak, and a clip must not carry seconds of the app's own voice before them. So
// two recorders run on one stream, half a segment apart, and each starts over when its segment is done. At any moment
// the older one began between half a segment and a whole segment ago: enough to hold the first word, never much more.
// `mark()` (the first words were noticed) stops the starting over; `take()` ends the older one and returns its clip.

const BITS_PER_SECOND = 24000;
const SEGMENT_MS = 1800;
// Words that were noticed but never became a change: the recorders start over again after this long.
const MARK_MAX_MS = 9000;
const STOP_WAIT_MS = 1500;
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/mp4"];

// The file name and plain type the API expects (as recorder.js names its clips). Kept here, not imported: this file is
// loaded with the app, and the recorder is not.
function clipFile(mime) {
  const base = String(mime || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (base.includes("mp4") || base.includes("m4a") || base.includes("aac"))
    return { filename: "speech.m4a", type: "audio/mp4" };
  return { filename: "speech.webm", type: "audio/webm" };
}

function pickMime() {
  const supports = window.MediaRecorder?.isTypeSupported;
  if (typeof supports !== "function") return "";
  return MIME_CHOICES.find((type) => window.MediaRecorder.isTypeSupported(type)) ?? "";
}

/** Whether this browser can keep such a recording at all. */
export function canRecordUnder() {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder === "function" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/**
 * Open the microphone and keep the rolling recording.
 * @param {{ segmentMs?: number }} [options]
 * @returns {{ mark: () => void, take: () => Promise<{ blob: Blob, filename: string, type: string } | null>, close: () => void }}
 */
export function openUnder({ segmentMs = SEGMENT_MS } = {}) {
  let stream = null;
  let closed = false;
  let markedAt = 0;
  let roll = null;
  const mimeType = canRecordUnder() ? pickMime() : "";
  /** @type {{ rec: MediaRecorder, chunks: Blob[], at: number }[]} */
  const slots = [];

  const begin = () => {
    const rec = new window.MediaRecorder(stream, {
      audioBitsPerSecond: BITS_PER_SECOND,
      ...(mimeType ? { mimeType } : {}),
    });
    const slot = { rec, chunks: [], at: Date.now() };
    rec.ondataavailable = (event) => {
      if (event.data?.size) slot.chunks.push(event.data);
    };
    rec.start();
    return slot;
  };
  const drop = (slot) => {
    try {
      slot.rec.ondataavailable = null;
      if (slot.rec.state !== "inactive") slot.rec.stop();
    } catch {
      // already stopped
    }
  };
  const release = () => {
    clearInterval(roll);
    for (const slot of slots.splice(0)) drop(slot);
    for (const track of stream?.getTracks?.() ?? []) track.stop();
    stream = null;
  };

  const ready = (async () => {
    if (!canRecordUnder()) return false;
    try {
      // The same preferences as the main recorder: the app's own voice is cancelled, the nearest voice is kept.
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
          voiceIsolation: true,
        },
      });
      if (closed) {
        for (const track of opened.getTracks()) track.stop();
        return false;
      }
      stream = opened;
      slots.push(begin());
      let turn = 0;
      roll = setInterval(() => {
        if (closed || !stream) return;
        if (markedAt && Date.now() - markedAt < MARK_MAX_MS) return;
        markedAt = 0;
        if (slots.length < 2) {
          slots.push(begin());
          return;
        }
        // The older one starts over; the other is now the older one.
        const index = turn % 2;
        turn += 1;
        const old = slots[index];
        slots[index] = begin();
        drop(old);
      }, segmentMs / 2);
      return true;
    } catch {
      return false;
    }
  })();

  return {
    /** The first words of something were noticed: keep what is being recorded. */
    mark() {
      if (!markedAt) markedAt = Date.now();
    },
    /** End it and return the clip that holds the words, or null when there is none. */
    async take() {
      const ok = await ready;
      if (!ok || closed || !slots.length) {
        closed = true;
        release();
        return null;
      }
      closed = true;
      clearInterval(roll);
      const slot = slots.reduce((a, b) => (a.at <= b.at ? a : b));
      const blob = await new Promise((resolve) => {
        const done = () =>
          resolve(new Blob(slot.chunks, { type: slot.rec.mimeType || mimeType || "audio/webm" }));
        const timer = setTimeout(done, STOP_WAIT_MS);
        slot.rec.onstop = () => {
          clearTimeout(timer);
          done();
        };
        try {
          slot.rec.stop();
        } catch {
          clearTimeout(timer);
          done();
        }
      });
      const mime = slot.rec.mimeType || mimeType;
      release();
      if (!blob.size) return null;
      return { blob, ...clipFile(mime) };
    },
    close() {
      if (closed) return;
      closed = true;
      release();
    },
  };
}
