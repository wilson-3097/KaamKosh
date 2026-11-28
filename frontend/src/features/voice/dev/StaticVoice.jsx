// DEV galleries and tests: a voice context that IS one preview state. Its actions do nothing unless
// `value` replaces them (a test passes spies).
import { useMemo } from "react";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { IDLE_VOICE, previewValue } from "./previews.js";

export function StaticVoice({ name = "idle", value, children }) {
  const full = useMemo(
    () => ({ ...(previewValue(name, IDLE_VOICE) ?? IDLE_VOICE), ...value }),
    [name, value],
  );
  return <VoiceContext.Provider value={full}>{children}</VoiceContext.Provider>;
}
