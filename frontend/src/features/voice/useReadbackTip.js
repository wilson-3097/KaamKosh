import { useEffect, useState } from "react";

const KEY = "kk.readbackTip";
const SHOWN_TIMES = 3;

/** True for the first three read-backs a person sees. Counts in localStorage; without storage it always shows. */
export function useReadbackTip() {
  const [seen] = useState(() => {
    try {
      return Number(localStorage.getItem(KEY)) || 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, String(seen + 1));
    } catch {
      // storage is off: the tip just keeps showing
    }
  }, [seen]);
  return seen < SHOWN_TIMES;
}
