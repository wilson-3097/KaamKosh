import { createContext, useContext } from "react";

/**
 * The element overlays portal into: the phone column inside MobileShell, the root inside WebShell.
 * Null on the first render and outside the shells (a portal then falls back to document.body).
 */
export const ColumnHostContext = createContext(null);

/** The overlay host element, or null. */
export function useColumnHost() {
  return useContext(ColumnHostContext);
}
