import { useSyncExternalStore } from "react";
import { FONT } from "@/components/ts/tokens.js";

/** The phone column's width on a tablet or a narrow desktop window (en-laptop). Written only here. */
export const MOBILE_COLUMN = 390;

/** At this viewport width and narrower the column fills the screen: no backdrop, no ring (D1). */
export const MOBILE_COLUMN_MAX = 480;

const FILL_QUERY = `(max-width: ${MOBILE_COLUMN_MAX}px)`;

function media() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(FILL_QUERY);
}

function subscribe(onChange) {
  const list = media();
  if (!list) return () => {};
  if (typeof list.addEventListener === "function") {
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }
  list.addListener?.(onChange);
  return () => list.removeListener?.(onChange);
}

function fillsNow() {
  return media()?.matches ?? false;
}

/** True while the viewport is MOBILE_COLUMN_MAX px wide or narrower (a phone). False in jsdom. */
export function useFillsViewport() {
  return useSyncExternalStore(subscribe, fillsNow, () => false);
}

// en-laptop: the page behind the column and the column's 1px ring.
const BACKDROP = {
  minHeight: "100dvh",
  background: "var(--surface-page)",
  display: "flex",
  justifyContent: "center",
  fontFamily: FONT,
};
const COLUMN = {
  width: `${MOBILE_COLUMN}px`,
  maxWidth: "100%",
  boxShadow: "0 0 0 1px var(--line)",
};

// D1: a phone 480px wide or narrower gets the whole width; the 390px artboard stretches.
const BACKDROP_FILL = {
  minHeight: "100dvh",
  display: "flex",
  justifyContent: "center",
  fontFamily: FONT,
};
const BACKDROP_FILL_BARE = { ...BACKDROP_FILL, background: "var(--surface-page)" };
const COLUMN_FILL = { width: "100%" };

/**
 * The frame of every phone-width page (en-laptop): a 390px column centred on the page colour
 * with a 1px ring, or the whole viewport on a phone. `bare`: the public passport page, whose
 * light content grows with the document.
 */
export default function MobileFrame({ bare = false, children }) {
  const fill = useFillsViewport();
  let backdrop = BACKDROP;
  if (fill) backdrop = bare ? BACKDROP_FILL_BARE : BACKDROP_FILL;
  return (
    <div data-frame={fill ? "fill" : "column"} style={backdrop}>
      <div style={fill ? COLUMN_FILL : COLUMN}>{children}</div>
    </div>
  );
}
