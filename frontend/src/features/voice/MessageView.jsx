import { Mic, RefreshCw, Undo2 } from "lucide-react";
import { Button, SheetActions, SheetHead } from "@/components/kk";
import { usePick, useT } from "@/i18n/index.jsx";
import { TITLE_ID, useHeadVoice } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

// The lines the app holds itself, by the voice loop's local error.
const OWN_LINES = {
  not_heard: "voice.notHeard",
  network: "reply.network",
  slow_down: "voice.slowDown",
  too_large: "voice.tooLong",
  not_saved: "voice.notSaved",
};

/**
 * Which badge and which second button a one-line reply gets.
 * `second`: "speak" (try again by voice), "retry" (send the same thing again), "undo", or null.
 */
export function messageLook(response, localError) {
  const card = response?.card ?? null;
  if (localError === "network" || card?.retry) return { badge: "network", second: "retry" };
  if (localError === "slow_down") return { badge: "error", second: "retry" };
  // Refused for good: sending it again would be refused again, so OK is the only button.
  if (localError === "not_saved") return { badge: "error", second: null };
  if (localError === "not_heard" || localError === "too_large") {
    return { badge: "error", second: "speak" };
  }
  if (response?.intent === "undo") return { badge: "undo", second: null };
  if (card?.kind === "done") return { badge: "saved", second: card.can_undo ? "undo" : null };
  if (card?.kind === "error") return { badge: card.doubt ? "doubt" : "error", second: "speak" };
  return { badge: "info", second: null };
}

/**
 * A badge, one sentence and its buttons: undo done and nothing to undo (B5, D6), the OK given (H2),
 * a doubt (D2, D3), not understood and not heard (E1, E2; W10), no network (E3), and the
 * refusals of the API (too long, wait a minute or the minutes it said, not saved).
 * The sentence is the API's reply; only the lines the app holds itself come from strings.
 */
export function MessageView({ response, localError }) {
  const { dismiss, undo, retry, startListening, micAvailable, micBlocked, waitMinutes } =
    useVoice();
  const t = useT();
  const pick = usePick();
  const head = useHeadVoice();

  const look = messageLook(response, localError);
  const waits = localError === "slow_down" && waitMinutes > 1;
  const own = waits
    ? t("voice.slowDownMinutes", { n: waitMinutes })
    : OWN_LINES[localError]
      ? t(OWN_LINES[localError])
      : "";
  const line =
    own || pick.line(response?.reply) || (look.badge === "network" ? t("reply.network") : "");
  const second = look.second === "speak" && (!micAvailable || micBlocked) ? null : look.second;

  return (
    <>
      <SheetHead badge={look.badge} line={line} id={TITLE_ID} {...head} />
      <SheetActions>
        {second === "undo" ? (
          <Button variant="outline" icon={Undo2} onClick={undo}>
            {t("action.undo")}
          </Button>
        ) : null}
        <Button variant={second && second !== "undo" ? "outline" : "ink"} onClick={dismiss}>
          {t("action.ok")}
        </Button>
        {second === "speak" ? (
          <Button variant="voice" icon={Mic} onClick={startListening}>
            {t("action.speak")}
          </Button>
        ) : null}
        {second === "retry" ? (
          <Button icon={RefreshCw} onClick={retry}>
            {t("action.retry")}
          </Button>
        ) : null}
      </SheetActions>
    </>
  );
}
