import { useCallback, useState } from "react";

/** The web pane's remembered state: "1" collapsed, "0" open. */
export const COLLAPSE_KEY = "kk-customer-list";
/** Narrower than this the pane starts collapsed (until the person opens it once): the middle needs the room. */
const TIGHT = "(max-width: 1100px)";

/** Whether the pane starts collapsed: what was remembered, else whether the window is tight. Safe where storage or matchMedia is missing. */
export function startCollapsed(): boolean {
  try {
    const saved = window.localStorage.getItem(COLLAPSE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {
    // storage blocked: fall through to the width
  }
  try {
    return window.matchMedia?.(TIGHT).matches ?? false;
  } catch {
    return false;
  }
}

/** [collapsed, set]: the choice is remembered in localStorage. */
export function useCollapsed(): [boolean, (next: boolean) => void] {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  const set = useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      // storage blocked: the choice lasts until the page closes
    }
  }, []);
  return [collapsed, set];
}
