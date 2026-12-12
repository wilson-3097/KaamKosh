import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/i18n/index.jsx";
import { speak, unlockAudio } from "@/speech/speak.js";

type Handle = { done: Promise<unknown>; stop: () => void };

/**
 * Read one line aloud with the app's voice (server TTS, then the device's), no VoiceProvider needed.
 * `toggle(text)` starts it, or stops it when this hook is already speaking. Stops on unmount.
 */
export function useSpeak() {
  const { lang } = useLang();
  const [speaking, setSpeaking] = useState(false);
  const mine = useRef<Handle | null>(null);

  const stop = useCallback(() => {
    if (!mine.current) return;
    mine.current.stop();
    mine.current = null;
    setSpeaking(false);
  }, []);

  const toggle = useCallback(
    (text: string) => {
      if (mine.current) return stop();
      unlockAudio().catch(() => {}); // inside the tap, so the server's clip may play
      const handle: Handle = speak(text, lang, { anyVoice: true });
      mine.current = handle;
      setSpeaking(true);
      const end = () => {
        if (mine.current !== handle) return;
        mine.current = null;
        setSpeaking(false);
      };
      handle.done.then(end, end);
    },
    [lang, stop],
  );

  // On unmount only: a line this hook started is cut, never another component's.
  useEffect(
    () => () => {
      mine.current?.stop();
      mine.current = null;
    },
    [],
  );

  return { speaking, toggle, stop };
}
