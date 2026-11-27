import { Mic, RefreshCw, Undo2 } from "lucide-react";
import { Button, SheetActions, SheetHead } from "@/components/kk";
import { usePick, useT } from "@/i18n/index.jsx";
import { TITLE_ID, useHeadVoice } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/**
 * Which badge and which second button a one-line reply gets.
 * `second`: "speak" (try again by voice), "retry" (send the same thing again), "undo", or null.
 */
export function messageLook(response, localError) {
  const card = response?.card ?? null;
  if (localError === "network" || card?.retry) return { badge: "network", second: "retry" };
  if (localError === "not_heard") return { badge: "error", second: "speak" };
  if (response?.intent === "undo") return { badge: "undo", second: null };
  if (card?.kind === "done") return { badge: "saved", second: card.can_undo ? "undo" : null };
  if (card?.kind === "error") return { badge: card.doubt ? "doubt" : "error", second: "speak" };
  return { badge: "info", second: null };
}

/**
 * A badge, one sentence and its buttons: undo done and nothing to undo (B5, D6), the OK given (H2),
 * a doubt (D2, D3), not understood and not heard (E1, E2; W10), no network (E3).
 * The sentence is the API's reply; only the two lines the app holds itself come from strings.
 */
export function MessageView({ response, localError }) {
  const { dismiss, undo, retry, startListening, micAvailable, micBlocked } = useVoice();
  const t = useT();
  const pick = usePick();
  const head = useHeadVoice();

  const look = messageLook(response, localError);
  const own =
    localError === "not_heard"
      ? t("voice.notHeard")
      : localError === "network"
        ? t("reply.network")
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
