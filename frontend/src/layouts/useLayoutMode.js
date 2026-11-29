import { useIsWide } from "./useIsWide.js";

/** "web" or "mobile": which of the two designs the app draws now. */
export function useLayoutMode() {
  return useIsWide() ? "web" : "mobile";
}
