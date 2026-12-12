// A reply the voice screen draws as "I did not catch that" (it offers Type or Speak again), not as a note.
export const isMissLook = (look: { actions?: { id: string }[] } | null | undefined) =>
  Boolean(look?.actions?.some((a) => a.id === "type" || a.id === "speak"));

/** True while the hands-free card (not the phone's voice screen) draws this turn: a wake word, or any turn where no phone overlay is mounted. */
export const cardDrawsTurn = (voice: { handsTurn?: boolean; handsVia?: string }) =>
  Boolean(voice.handsTurn) &&
  (voice.handsVia === "wake" || document.documentElement.dataset.kkPhoneVoice !== "1");
