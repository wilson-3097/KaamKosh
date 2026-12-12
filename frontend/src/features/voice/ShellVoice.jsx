// What the signed-in shells (web and phone) give the voice loop: they keep hands-free listening on every screen, and
// draw a compact switch on the screens that have no voice dock. Both work with no provider (a shell drawn alone in a test).
import { useContext, useEffect } from "react";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";

/** Tell the voice loop a signed-in shell is on screen, until this one leaves. `enabled` false does nothing. */
export function useShellAttach(enabled = true) {
  const attach = useContext(VoiceContext)?.attachShell;
  useEffect(() => (enabled ? attach?.() : undefined), [attach, enabled]);
}

/**
 * The hands-free switch for a screen with no dock (Insights, Ask, My work, Profile, Settings). It draws nothing where a
 * dock or panel draws it already, where the voice loop is missing, or where hands-free cannot work and is off.
 * `tone`: "light" | "dark" (the web header is dark); `compact`: the phone's one-icon switch.
 */
export default function ShellHandsFree({ tone = "dark", compact = false }) {
  const hf = useContext(VoiceContext)?.handsFree;
  // `docked` is a real boolean from the provider: anything else (a gallery, a fake) draws nothing here.
  if (hf?.docked !== false) return null;
  if (!hf.available && !hf.on) return null;
  return <HandsFreeToggle tone={tone} compact={compact} />;
}
