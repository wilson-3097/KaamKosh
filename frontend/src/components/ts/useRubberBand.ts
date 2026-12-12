import { type RefObject, useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion.ts";

/**
 * Drag the element with the pointer along `axis`; it follows at `resist` (0..1) of the finger and springs back on release.
 * Transform only, no state change, no dismissal: pair it with the caller's own close button. Reduced motion: does nothing.
 */
export function useRubberBand(
  ref: RefObject<HTMLElement | null>,
  { axis = "y", resist = 0.35 }: { axis?: "x" | "y"; resist?: number } = {},
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    let start: number | null = null;
    const pos = (e: PointerEvent) => (axis === "y" ? e.clientY : e.clientX);
    const down = (e: PointerEvent) => {
      start = pos(e);
      el.style.transition = "none";
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (start === null) return;
      const d = (pos(e) - start) * resist;
      el.style.transform = axis === "y" ? `translateY(${d}px)` : `translateX(${d}px)`;
    };
    const up = () => {
      if (start === null) return;
      start = null;
      el.style.transition = "transform var(--dur-panel) var(--ease-spring)";
      el.style.transform = "";
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [ref, axis, resist]);
}
