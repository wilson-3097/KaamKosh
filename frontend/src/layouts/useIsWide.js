import { useSyncExternalStore } from "react";

/** The web design: a desktop-class pointer in a window wider than 1024px (ARCHITECTURE 3.1). */
export const WEB_QUERY = "(min-width: 1025px) and (hover: hover) and (pointer: fine)";

/** A desktop-class pointer at any width: replies are never spoken here (owner decision D3). */
export const DESK_QUERY = "(hover: hover) and (pointer: fine)";

function media(query) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(query);
}

/** True when the web design applies right now. False where matchMedia is missing (jsdom). */
export function isWebNow() {
  return media(WEB_QUERY)?.matches ?? false;
}

/** True on a desktop-class pointer right now. False where matchMedia is missing. */
export function isDeskNow() {
  return media(DESK_QUERY)?.matches ?? false;
}

/** True on a phone or tablet (a coarse pointer). False where matchMedia is missing. */
export function isTouchNow() {
  return media("(pointer: coarse)")?.matches ?? false;
}

function subscribe(onChange) {
  const list = media(WEB_QUERY);
  if (!list) return () => {};
  if (typeof list.addEventListener === "function") {
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }
  list.addListener?.(onChange);
  return () => list.removeListener?.(onChange);
}

/**
 * True while the web design applies: follows window resizes across 1025px live. Phones, tablets
 * (pointer: coarse) and desktop windows 1024px or narrower get the phone-width design.
 */
export function useIsWide() {
  return useSyncExternalStore(subscribe, isWebNow, () => false);
}
