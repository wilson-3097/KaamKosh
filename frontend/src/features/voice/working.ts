import { useEffect, useState } from "react";

// The "working" line between the last word heard and the filled fields, so the card never sits still.
export const WORKING_KEYS = [
  "voice.working.understanding",
  "voice.working.amount",
  "voice.working.fields",
] as const;
export const WORKING_STEP_MS = 1800; // each line stays this long; the last one stays until the wait ends
export const QUIET_SHOW_MS = 1000; // words stopped coming this long ago: the sentence is about to be sent

/** The line to show after `waitedMs` of waiting, or null when nothing is being waited on. */
export function workingKey(active: boolean, waitedMs: number): string | null {
  if (!active) return null;
  const at = Math.min(Math.floor(Math.max(0, waitedMs) / WORKING_STEP_MS), WORKING_KEYS.length - 1);
  return WORKING_KEYS[at] ?? null;
}

/**
 * The working line for a turn: while the reply is awaited (`kind` "thinking"), and already while listening once the
 * words have stopped for a moment. Any other kind (read-back, saved, error, closed) ends it.
 */
export function useWorking(kind: string | null, partial: string): string | null {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    setPaused(false);
    if (kind !== "listening" || !partial) return;
    const id = setTimeout(() => setPaused(true), QUIET_SHOW_MS);
    return () => clearTimeout(id);
  }, [kind, partial]);
  const active = kind === "thinking" || (kind === "listening" && paused);
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    setWaited(0);
    if (!active) return;
    const began = Date.now();
    const id = setInterval(() => setWaited(Date.now() - began), 300);
    return () => clearInterval(id);
  }, [active]);
  return workingKey(active, waited);
}
