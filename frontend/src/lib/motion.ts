import { type CSSProperties, useEffect, useState } from "react";

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Entry rise (8px + fade, 320ms, 40ms stagger, max 5 steps). Same motion as the `.rise` class. */
export function riseStyle(i: number): CSSProperties {
  if (prefersReducedMotion()) return {};
  const step = Math.max(0, Math.min(Math.trunc(i) || 0, 5));
  return {
    animation: `rise 320ms var(--ease, cubic-bezier(.22,1,.36,1)) ${step * 40}ms backwards`,
  };
}

const KEY = "kk_cu:";

function seenThisSession(key: string): boolean {
  try {
    return sessionStorage.getItem(KEY + key) !== null;
  } catch {
    return false;
  }
}

function markSeen(key: string): void {
  try {
    sessionStorage.setItem(KEY + key, "1");
  } catch {
    // storage blocked: the count-up may replay, harmless
  }
}

/**
 * Counts 0 -> target over 1s, once per session per `key`. A later mount, or reduced motion,
 * shows the final value at once.
 */
export function useCountUp(target: number, key: string, ms = 1000): number {
  const [skip] = useState(() => prefersReducedMotion() || seenThisSession(key));
  const [value, setValue] = useState(skip ? target : 0);
  useEffect(() => {
    if (skip) {
      setValue(target);
      return undefined;
    }
    markSeen(key);
    let raf = 0;
    let start: number | null = null;
    const frame = (ts: number) => {
      start ??= ts;
      const p = Math.min(1, (ts - start) / ms);
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [skip, target, key, ms]);
  return value;
}
