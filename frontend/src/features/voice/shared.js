import { QueryClientContext } from "@tanstack/react-query";
import { useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { KEYS } from "@/data/keys.js";
import { useHints } from "@/data/queries.js";
import { lineLang, pickLine, useLang } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { heldLook, replyLook } from "./replyLook.js";
import { runNextChip, runReplyAction, runReplyRow } from "./surface.js";
import { useVoice, VoiceContext } from "./VoiceProvider.jsx";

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
  const {
    phase,
    response,
    localError,
    waitMinutes,
    waitSeconds,
    ending,
    speechLang,
    micAvailable,
    micBlocked,
    context,
  } = voice;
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
      waitSeconds: waitSeconds ?? null,
      ending: ending ?? null,
      speechLang: speechLang ?? "hi",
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
    waitSeconds,
    ending,
    speechLang,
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

/** The read-back state of the voice loop ({ state, reason, line, retry }), or null outside a VoiceProvider. */
export function useReadback() {
  return useContext(VoiceContext)?.readback ?? null;
}

/** The look of the read-back card while a sentence waits to be saved (voice.held), or null. */
export function useHeldLook() {
  const { held, speechLang } = useVoice();
  const { lang } = useLang();
  return useMemo(
    () => (held ? heldLook({ held, lang, speechLang: speechLang ?? "hi" }) : null),
    [held, lang, speechLang],
  );
}

const NO_HINTS = [];
// The API's own names of the screens it has example sentences for.
const HINT_SCREENS = { jobs: "jobs", home: "jobs", job: "job", hisaab: "hisaab", ask: "ask" };

/** The API's screen name for a voice context screen ("home" is the Jobs examples). */
export function hintScreenFor(screen) {
  return HINT_SCREENS[screen] ?? "jobs";
}

/**
 * The server's example sentences for a screen, for the dock and the panel: `{ hints, isLoading }`,
 * `hints` as `[{ key, say, why }]` (`say` is the sentence in the screen's language, `send` the one a tap sends as typed; `why` is the server's
 * note or ""). `screen` is a voice context screen ("jobs", "job", "hisaab", "ask", "home") or the
 * API's own "first_run"; left out, it is the screen the voice loop is on. Tapping one: `voice.submitText(hint.send)`.
 */
export function useVoiceHints(screen) {
  const voice = useVoice();
  const { lang } = useLang();
  const wanted =
    screen === "first_run" ? "first_run" : hintScreenFor(screen ?? voice.context?.screen);
  const query = useHints(wanted, { enabled: voice._hints === undefined });
  const list = voice._hints ?? query.data?.hints ?? NO_HINTS;
  const hints = useMemo(
    () =>
      list.map((item, index) => ({
        key: `${wanted}-${index}`,
        say: pickLine(lang, item.say),
        // What a tap sends: the Latin words as the server wrote them.
        send: typeof item.say === "string" ? item.say : (item.say?.en ?? item.say?.hi ?? ""),
        why: pickLine(lang, item.why),
        // The sentence to say stays Hindi or English (the mic reads only those): on another screen language its
        // reason, which the server does translate, goes before it so the chip is not all English.
        label: lineLang(lang, item.say) === lang ? "" : pickLine(lang, item.why),
      })),
    [list, lang, wanted],
  );
  return { hints, isLoading: voice._hints === undefined && query.isLoading };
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
  const onChip = useCallback((chip) => runNextChip(chip, { voice, navigate }), [voice, navigate]);
  return { onAction, onRow, onChip };
}
