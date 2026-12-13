import { type CSSProperties, useEffect, useRef, useState } from "react";

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Entry rise (8px + fade, 200ms, 20ms stagger, max 3 steps). Same motion as the `.rise` class. */
export function riseStyle(i: number): CSSProperties {
  if (prefersReducedMotion()) return {};
  const step = Math.max(0, Math.min(Math.trunc(i) || 0, 3));
  return {
    animation: `rise 200ms var(--ease, cubic-bezier(.22,1,.36,1)) ${step * 20}ms backwards`,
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

/** Rolls from the last shown value to `target` (cubic ease-out). First render and reduced motion show it at once. */
export function useTween(target: number, ms = 400): number {
  const from = useRef(target);
  const [value, setValue] = useState(target);
  useEffect(() => {
    // A first load (0 to the real value) or a hidden tab snaps: a money figure must never sit mid-roll.
    if (prefersReducedMotion() || from.current === target || from.current === 0 || document.hidden) {
      from.current = target;
      setValue(target);
      return undefined;
    }
    const start = from.current;
    let raf = 0;
    let t0: number | null = null;
    const frame = (ts: number) => {
      t0 ??= ts;
      const p = Math.min(1, (ts - t0) / ms);
      const v = start + (target - start) * (1 - (1 - p) ** 3);
      from.current = v;
      setValue(Math.round(v));
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // rAF stops in a background tab; the timer guarantees the final value.
    const done = setTimeout(() => {
      from.current = target;
      setValue(target);
    }, ms + 100);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
    };
  }, [target, ms]);
  return value;
}
