import { useCallback, useEffect, useState } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";
import { readStored, writeStored } from "@/lib/storage.js";

export const DISMISS_KEY = "kk.installDismissed";
export const DISMISS_DAYS = 14;
export const SHOW_DELAY_MS = 3000;

type Choice = { outcome: "accepted" | "dismissed" };
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<Choice> };

function installed() {
  const standalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  return standalone || (navigator as { standalone?: boolean }).standalone === true;
}

function phoneWidth() {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 640px)").matches;
}

function dismissedRecently() {
  const at = Number(readStored(DISMISS_KEY));
  return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_DAYS * 864e5;
}

/** `{ visible, install, dismiss }`: shown ~3s after Chrome offers an install, on a phone, once per 14 days. */
export function useInstallPrompt() {
  const wide = useIsWide();
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onOffer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener("beforeinstallprompt", onOffer);
    window.addEventListener("appinstalled", onInstalled);
    const timer = setTimeout(() => setReady(true), SHOW_DELAY_MS);
    return () => {
      window.removeEventListener("beforeinstallprompt", onOffer);
      window.removeEventListener("appinstalled", onInstalled);
      clearTimeout(timer);
    };
  }, []);

  const dismiss = useCallback(() => {
    writeStored(DISMISS_KEY, Date.now());
    setEvent(null);
  }, []);

  const install = useCallback(async () => {
    if (!event) return;
    setEvent(null);
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "dismissed") writeStored(DISMISS_KEY, Date.now());
    } catch {
      // The browser refused a second prompt: the card stays hidden.
    }
  }, [event]);

  const visible =
    ready && event !== null && !wide && phoneWidth() && !installed() && !dismissedRecently();
  return { visible, install, dismiss };
}
