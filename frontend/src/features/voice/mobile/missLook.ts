// A reply the voice screen draws as "I did not catch that" (it offers Type or Speak again), not as a note.
export const isMissLook = (look: { actions?: { id: string }[] } | null | undefined) =>
  Boolean(look?.actions?.some((a) => a.id === "type" || a.id === "speak"));

/** True while the hands-free card (not the phone's voice screen) draws this turn: only where no phone overlay is mounted. */
export const cardDrawsTurn = (voice: { handsTurn?: boolean }) =>
  Boolean(voice.handsTurn) && document.documentElement.dataset.kkPhoneVoice !== "1";
