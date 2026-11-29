import { QueryClientContext } from "@tanstack/react-query";
import { useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { KEYS } from "@/data/keys.js";
import { useLang } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { replyLook } from "./replyLook.js";
import { runReplyAction, runReplyRow } from "./surface.js";
import { useVoice } from "./VoiceProvider.jsx";

/** The id every reply puts on its title, so the sheet or dialog is named by it. */
export const TITLE_ID = "voice-surface-title";

/** True for a service centre (job numbers, vehicles, who has the job); false for a solo worker. */
export function useIsTeam() {
  const { me } = useSession();
  return me?.shop?.kind === "team";
}

/** The mark that goes with an amount: estimate, paid, pending or partial; null when none applies. */
export function moneyMark({ amount_kind, payment }) {
  if (amount_kind === "estimate") return "estimate";
  if (payment === "received") return "paid";
  if (payment === "pending") return "pending";
  if (payment === "partial") return "partial";
  return null;
}

/** "Sharma ji · Swift" for a service centre, "Sharma ji" for a solo worker. */
export function jobNames(pick, job, team) {
  const customer = pick.field(job, "customer");
  if (!team) return customer;
  return [customer, pick.field(job, "vehicle")].filter(Boolean).join(" · ");
}

/**
 * The strong part of the web panel's context chip: "Job 141 · Sharma ji · Swift" in a service
 * centre, "Sharma ji · Sector 12" for a solo worker. Null when there is nothing to name.
 */
export function contextLabel(t, { number, customer, vehicle, place } = {}, team) {
  const parts = team
    ? [number ? t("voice.context.job", { n: number }) : "", customer, vehicle]
    : [customer, place];
  const label = parts.filter(Boolean).join(" · ");
  return label || null;
}

/**
 * The look of the reply on show (see replyLook.js), or null when no reply is on show.
 * `platform`: "phone" (the bottom sheet) or "web" (the panel card).
 */
export function useReplyLook(platform) {
  const voice = useVoice();
  const { lang } = useLang();
  const { me } = useSession();
  // Read without requiring a provider: a gallery or a test may draw a reply without one.
  const client = useContext(QueryClientContext);
  const { phase, response, localError, waitMinutes, micAvailable, micBlocked, context } = voice;
  // A DEV preview brings its fixture's own shop kind, person and clock.
  const team = voice._team ?? me?.shop?.kind === "team";
  const meName = voice._meName ?? me?.user?.name ?? null;
  const fixedNow = voice._now ?? null;
  const kept = voice.keptRecording === true;
  const screen = context?.screen ?? "jobs";
  const micUsable = micAvailable && !micBlocked;
  return useMemo(() => {
    if (phase !== "reply") return null;
    return replyLook({
      response,
      localError,
      waitMinutes,
      lang,
      team,
      micUsable,
      platform,
      screen,
      keptRecording: kept,
      meName,
      now: fixedNow ?? new Date(),
      // A history answer names the open job by its number, read from the jobs list on screen.
      numberOf: (jobId) =>
        client?.getQueryData(KEYS.jobs)?.jobs?.find((job) => job.id === jobId)?.number ?? null,
    });
  }, [
    phase,
    response,
    localError,
    waitMinutes,
    lang,
    team,
    micUsable,
    platform,
    screen,
    kept,
    meName,
    fixedNow,
    client,
  ]);
}

/** What the reply's buttons and rows do, bound to the voice loop and the router. */
export function useReplyActions(look, { focusComposer } = {}) {
  const voice = useVoice();
  const navigate = useNavigate();
  const onAction = useCallback(
    (id) => runReplyAction(id, { voice, look, navigate, focusComposer }),
    [voice, look, navigate, focusComposer],
  );
  const onRow = useCallback((row) => runReplyRow(row, { voice, navigate }), [voice, navigate]);
  return { onAction, onRow };
}
