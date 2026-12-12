import { type CSSProperties, type ReactNode, useRef } from "react";
import { useDragScroll } from "./useDragScroll.ts";

const FADE =
  "linear-gradient(to right, transparent, #000 var(--fade-l, 0px), #000 calc(100% - var(--fade-r, 0px)), transparent)";

/**
 * A sideways-scrolling row for phone screens: touch swipe with snap, mouse drag, wheel and arrow keys,
 * and an edge fade only on the side that has more. Bleeds 16px to the page edge and pads 16px back.
 * `label` makes it a focusable region; pass `role` (and no label) to keep the row's own role, e.g. a tablist.
 */
export function ScrollRow({
  label,
  role = "region",
  gap = 10,
  padY = 0,
  style,
  children,
}: {
  label?: string;
  role?: string;
  gap?: number;
  padY?: number;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDragScroll(ref);
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: role is "region" unless the caller passes tablist, both take a label
    <div
      ref={ref}
      role={role}
      aria-label={label}
      tabIndex={label ? 0 : undefined}
      style={{
        display: "flex",
        gap,
        overflowX: "auto",
        margin: "0 -16px",
        padding: `${padY}px 16px`,
        scrollbarWidth: "none",
        scrollSnapType: "x proximity",
        scrollPaddingInline: 16,
        overscrollBehaviorX: "contain",
        touchAction: "pan-x pan-y",
        cursor: "grab",
        WebkitMaskImage: FADE,
        maskImage: FADE,
        ...style,
        // iOS momentum scrolling; not in the CSSProperties type
        ...({ WebkitOverflowScrolling: "touch" } as CSSProperties),
      }}
    >
      {children}
    </div>
  );
}
