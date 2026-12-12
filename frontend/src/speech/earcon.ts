// Short two-note cues made with WebAudio: no files, no voice, so they work where speechSynthesis does not.

export type Cue = "wake" | "saved" | "error";

// [first Hz, second Hz, wave]: up for "listening" and "saved" (higher, longer), down for "error".
const NOTES: Record<Cue, [number, number, OscillatorType]> = {
  wake: [660, 880, "sine"],
  saved: [784, 1175, "sine"],
  error: [330, 220, "triangle"],
};
const NOTE_S = 0.11;
const PEAK = 0.1; // modest: it is heard next to the user's own voice
/** How long a cue lasts, so the caller can open the mic after it, not under it. */
export const CUE_MS = Math.round(NOTE_S * 2 * 1000) + 60;

type AudioCtor = typeof AudioContext;
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** The page's one AudioContext, unlocked by the first tap: the recorder measures levels on it, so a mic opened with no tap still reads. */
export function sharedAudioContext(): AudioContext | null {
  return context();
}

/**
 * Wake the audio context: call it inside a tap or key. Resolves true only once the context is really "running"
 * (it stays suspended until the page has had a user activation), false where WebAudio is missing or refused.
 */
export function resumeAudio(): Promise<boolean> {
  const c = context();
  if (!c) return Promise.resolve(false);
  if (c.state === "running") return Promise.resolve(true);
  try {
    return Promise.resolve(c.resume()).then(
      () => c.state === "running",
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}
/** The same, under the name the cues have always used. */
export const unlockAudio = resumeAudio;

// pointerdown is not an activation event for touch: listen for the ones that are, until the context really runs.
const GESTURES = ["pointerup", "keydown", "click"] as const;
function removeGestureListeners(): void {
  for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true });
}
function onGesture(): void {
  void resumeAudio().then((running) => {
    if (running) removeGestureListeners();
  });
}
if (typeof window !== "undefined") {
  for (const type of GESTURES)
    window.addEventListener(type, onGesture, { capture: true, passive: true });
}

/** Play a cue now. Silent (and harmless) where WebAudio is missing or still locked. Returns whether it was started. */
export function playCue(cue: Cue): boolean {
  const c = context();
  if (!c) return false;
  if (c.state !== "running") {
    // Locked (no tap yet on this page): notes scheduled now would all sound late, at the next tap.
    void c.resume().catch(() => {});
    return false;
  }
  const [a, b, wave] = NOTES[cue];
  const t0 = c.currentTime + 0.01;
  try {
    [a, b].forEach((hz, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      const at = t0 + i * NOTE_S;
      osc.type = wave;
      osc.frequency.setValueAtTime(hz, at);
      // a quick fade in and out: no click
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(PEAK, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + NOTE_S * (i === 1 ? 1.5 : 1));
      osc.connect(gain).connect(c.destination);
      osc.start(at);
      osc.stop(at + NOTE_S * 1.6);
    });
  } catch {
    return false;
  }
  return true;
}
