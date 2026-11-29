// The manager's Home on the phone (meena-home). U5.
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/api";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MPendingBanner } from "@/components/ts/m/MPending.jsx";
import { PageTitle22 } from "@/components/ts/m/MTitles.jsx";
import { pendingOf } from "@/data/derive.js";
import { useJobs, usePendingCostRequests, useSummary } from "@/data/queries.js";
import { takeDecide } from "@/features/job/returnFocus.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dayHeader, istDay, money } from "@/lib/format.js";
import {
  AwaitingCard,
  CostRequestCard,
  CountTile,
  LoadFailed,
  Loading,
  TILE_GRID,
  TodayBox,
} from "./homeParts.jsx";

const BODY = { padding: "20px", gap: "14px" };

/** "Reddy ji · i20": the customer and the vehicle, whichever exist (Latin in both languages). */
function named(job) {
  return [job.customer, job.vehicle].filter(Boolean).join(" · ");
}

/** Why a save failed, in the two words the page has for it. */
const failure = (error) => (error?.code === "network" ? "network" : "other");

/** /home for a manager on a phone: today, four counts, what waits for an OK, what money is owed. */
export default function MobileHome() {
  const t = useT();
  const { lang } = useLang();
  const voice = useVoice();
  const summary = useSummary();
  const jobs = useJobs();
  const data = summary.data;
  const { requests } = usePendingCostRequests(data?.tiles?.open);
  const owed = pendingOf(jobs.data?.jobs ?? []);

  // Back from the reasons sheet: the keyboard returns to the "No" it came from.
  const cardsShown = requests.length > 0;
  useEffect(() => {
    if (!cardsShown) return;
    const updateId = takeDecide();
    if (updateId === null) return;
    document.querySelector(`[data-update="${updateId}"] a`)?.focus({ preventScroll: true });
  }, [cardsShown]);

  // present() shows the answer with Undo and reads the lists again.
  const confirm = useMutation({
    mutationFn: (id) => (id === "all" ? api.confirmAll() : api.confirmJob(id)),
    onSuccess: (response) => voice.present(response),
  });
  const decide = useMutation({
    mutationFn: (updateId) => api.decide(updateId, { decision: "yes" }),
    onSuccess: (response) => voice.present(response),
  });
  const anySaving = confirm.isPending || decide.isPending;

  const awaiting = (data?.to_confirm ?? []).map((job) => ({
    id: job.id,
    number: job.number,
    title: named(job),
    sub: [job.assignee, money(job.total)].filter(Boolean).join(" · "),
  }));
  const counts = data?.counts;

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="home" hint={t("voice.hint.home")} />}>
      <PageTitle22>{t("nav.home")}</PageTitle22>
      {summary.isError && !data ? (
        <LoadFailed onRetry={() => summary.refetch()} busy={summary.isFetching} />
      ) : null}
      {!data && !summary.isError ? <Loading /> : null}
      {data ? (
        <>
          <TodayBox
            day={dayHeader(lang, istDay(), new Date())}
            line={pickLine(lang, data.today?.line)}
          />
          <div style={TILE_GRID}>
            <CountTile tile="open" label={t("m.home.tile.open")} count={counts.open} />
            <CountTile tile="late" label={t("status.late")} count={counts.overdue} />
            <CountTile tile="parts" label={t("m.home.tile.parts")} count={counts.waiting_parts} />
            <CountTile
              tile="awaiting"
              label={t("m.home.tile.awaiting")}
              count={counts.to_confirm}
            />
          </div>
          {awaiting.length > 0 ? (
            <AwaitingCard
              rows={awaiting}
              busy={anySaving}
              busyId={confirm.isPending ? confirm.variables : null}
              failed={confirm.isError ? failure(confirm.error) : null}
              onOk={(id) => confirm.mutate(id)}
              onOkAll={() => confirm.mutate("all")}
            />
          ) : null}
          {requests.map((request) => (
            <CostRequestCard
              key={request.updateId}
              request={{
                updateId: request.updateId,
                jobId: request.job.id,
                number: request.job.number,
                title: named(request.job),
                said: pickLine(lang, request.text),
                meta:
                  t("m.home.costMeta", {
                    name: request.author,
                    amount: money(request.amount ?? 0),
                  }) + (request.job.status === "waiting_parts" ? "" : t("m.home.costNotWaiting")),
              }}
              busy={decide.isPending && decide.variables === request.updateId}
              disabled={anySaving}
              failed={
                decide.isError && decide.variables === request.updateId
                  ? failure(decide.error)
                  : null
              }
              onApprove={() => decide.mutate(request.updateId)}
            />
          ))}
          {owed.count > 0 ? (
            <MPendingBanner
              to="/hisaab"
              label={t("m.home.pending")}
              amount={owed.total}
              jobs={owed.count}
              pad="14px 16px"
            />
          ) : null}
          <MButton variant="secondary" size="48" icon="list" to="/jobs">
            {t("m.home.allJobCards")}
          </MButton>
        </>
      ) : null}
    </MobileShell>
  );
}
