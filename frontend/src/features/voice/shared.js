import { useWide } from "@/components/kk";
import { useSession } from "@/session/index.jsx";
import { useVoice } from "./VoiceProvider.jsx";

/** The id every surface puts on its heading, so the sheet or pop-up is named by it. */
export const TITLE_ID = "voice-surface-title";

/** True for a service centre (job numbers, vehicles, who has the job); false for a solo worker. */
export function useIsTeam() {
  const { me } = useSession();
  return me?.shop?.kind === "team";
}

/**
 * The speaker button of a sheet head: on the phone, while the reply is being read out.
 * Spread the result into SheetHead. The web has no speaker button.
 */
export function useHeadVoice() {
  const { speaking, stopSpeaking } = useVoice();
  const wide = useWide();
  if (wide || !speaking) return {};
  return { onStopVoice: stopSpeaking, speaking: true };
}

/** The mark that goes with an amount: estimate, paid or pending; null when none applies. */
export function moneyMark({ amount_kind, payment }) {
  if (amount_kind === "estimate") return "estimate";
  if (payment === "received") return "paid";
  if (payment === "pending") return "pending";
  return null;
}

/** "शर्मा जी · स्विफ्ट" for a service centre, "शर्मा जी" for a solo worker. */
export function jobNames(pick, job, team) {
  const customer = pick.field(job, "customer");
  if (!team) return customer;
  return [customer, pick.field(job, "vehicle")].filter(Boolean).join(" · ");
}
