import { useCallback, useEffect, useRef, useState } from "react";
import { buzz } from "@/lib/haptic.ts";

const SHOWN_MS = 1500;

/** Put text on the clipboard; the old way when the new one is missing or refused. */
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the old way
  }
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    const done = document.execCommand?.("copy") ?? false;
    box.remove();
    return done;
  } catch {
    return false;
  }
}

/** The address of the public page for a passport token. */
export function passportAddress(token) {
  return `${window.location.origin}/p/${token}`;
}

/**
 * Share the public page: the phone's share sheet when there is one, else copy the address,
 * and when that is refused too, open the page.
 * Returns `{ share(), copy(), copied }`; `copied` is true for 1.5 seconds after a copy.
 * copy(): copies the address only, never opens the share sheet (the web "Copy link" button).
 */
export function useShareLink(token, title) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showCopied = useCallback(() => {
    setCopied(true);
    buzz(15);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), SHOWN_MS);
  }, []);

  const copy = useCallback(async () => {
    if (!token || !(await copyText(passportAddress(token)))) return false;
    showCopied();
    return true;
  }, [token, showCopied]);

  const share = useCallback(async () => {
    if (!token) return;
    const url = passportAddress(token);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the share sheet is an answer, not a failure.
        if (error?.name === "AbortError") return;
      }
    }
    if (!(await copyText(url))) {
      // Neither sharing nor copying works here: open the public page itself.
      window.location.assign(url);
      return;
    }
    showCopied();
  }, [token, title, showCopied]);

  return { share, copy, copied };
}
