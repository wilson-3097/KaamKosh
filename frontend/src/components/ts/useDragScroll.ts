import { type RefObject, useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion.ts";

const DRAG_MIN = 5;
const FADE_PX = 18;

/**
 * Makes a sideways-scrolling row work without a touch screen: vertical wheel and trackpad scroll it,
 * a mouse drag scrolls it (under 5px is still a click), Left/Right scroll it when the row itself has focus.
 * It also keeps the edge-fade custom properties --fade-l / --fade-r in step with the scroll position.
 */
export function useDragScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const max = () => el.scrollWidth - el.clientWidth;
    const fade = () => {
      el.style.setProperty("--fade-l", el.scrollLeft > 1 ? `${FADE_PX}px` : "0px");
      el.style.setProperty("--fade-r", el.scrollLeft < max() - 1 ? `${FADE_PX + 10}px` : "0px");
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const goingRight = e.deltaY > 0;
      if (goingRight ? el.scrollLeft >= max() - 1 : el.scrollLeft <= 0) return; // let the page scroll
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    const key = (e: KeyboardEvent) => {
      if (e.target !== el || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const step = (e.key === "ArrowRight" ? 1 : -1) * Math.max(120, el.clientWidth * 0.6);
      if (prefersReducedMotion() || !el.scrollBy) el.scrollLeft += step;
      else el.scrollBy({ left: step, behavior: "smooth" });
      e.preventDefault();
    };
    let from: { x: number; left: number } | null = null;
    let dragged = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      from = { x: e.clientX, left: el.scrollLeft };
      dragged = false;
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (!dragged && Math.abs(dx) < DRAG_MIN) return;
      if (!dragged) {
        dragged = true;
        el.style.cursor = "grabbing";
        el.style.userSelect = "none";
        el.style.scrollSnapType = "none"; // snap would fight the drag
      }
      el.scrollLeft = from.left - dx;
    };
    const up = () => {
      from = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.style.cursor = "";
      el.style.userSelect = "";
      el.style.scrollSnapType = "";
    };
    // a real drag ends in a click on whatever is under the pointer: swallow that one
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const dragstart = (e: Event) => e.preventDefault(); // no native link/image drag
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fade) : null;
    ro?.observe(el);
    fade();
    el.addEventListener("scroll", fade, { passive: true });
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("keydown", key);
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", click, true);
    el.addEventListener("dragstart", dragstart);
    return () => {
      up();
      ro?.disconnect();
      el.removeEventListener("scroll", fade);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("keydown", key);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dragstart", dragstart);
    };
  }, [ref]);
}
