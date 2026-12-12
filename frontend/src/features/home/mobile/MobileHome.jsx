// The manager's Home on the phone (meena-home). U5.
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/api";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { useBrief, usePendingCostRequests, useSummary } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { takeDecide } from "@/features/job/returnFocus.js";
import HomeHandsFree from "@/features/voice/mobile/HomeHandsFree.tsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { clock24, jobsCount, money } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { greetKey, istHour, sinceText, useDayFigures, useOwed } from "../gapShared.js";
import { DayStrip, Greeting, OwedCard, WaitingCard } from "./gapParts.jsx";
import { CostRequestCard, LoadFailed, Loading } from "./homeParts.jsx";

const BODY = { padding: "16px", gap: "14px" };

/** "Reddy ji · i20": the customer and the vehicle, whichever exist (Latin in both languages). */
function named(lang, job) {
  return [pickField(lang, job, "customer"), pickField(lang, job, "vehicle")]
    .filter(Boolean)
    .join(" · ");
}

/** Why a save failed, in the two words the page has for it. */
const failure = (error) => (error?.code === "network" ? "network" : "other");

/** The payment mark of a waiting job as the API reads it; none for a job with no payment. */
function paymentMark(t, job) {
  if (job.payment === "received") return { key: "paid", label: t("pay.paid") };
  if (job.payment === "partial") return { key: "partial", label: t("pay.partial") };
  if (job.payment === "pending") return { key: "pending", label: t("pay.pending") };
  return null;
}

/** /home for a manager on a phone: the morning line, the day, what waits for an OK, what is owed. */
export default function MobileHome() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const voice = useVoice();
  const summary = useSummary();
  const brief = useBrief();
  const data = summary.data;
  const { requests } = usePendingCostRequests(data?.tiles?.open);
  const owed = useOwed();
  const figures = useDayFigures();
  const [remindFor, setRemindFor] = useState(null);
  const go = useNavigate();

  // Back from the reasons sheet: the keyboard returns to the "No" it came from.
  const cardsShown = requests.length > 0;
  useEffect(() => {
    if (!cardsShown) return;
    const updateId = takeDecide();
    if (updateId === null) return;
    document.querySelector(`[data-update="${updateId}"] button`)?.focus({ preventScroll: true });
  }, [cardsShown]);

  // present() shows the answer with Undo and reads the lists again.
  const confirm = useMutation({
    mutationFn: () => api.confirmAll(),
    onSuccess: (response) => voice.present(response),
  });
  const confirmOne = useMutation({
    mutationFn: (jobId) => api.confirmJob(jobId),
    onSuccess: (response) => voice.present(response),
  });
  const decide = useMutation({
    mutationFn: (updateId) => api.decide(updateId, { decision: "yes" }),
    onSuccess: (response) => voice.present(response),
  });
  const anySaving = confirm.isPending || confirmOne.isPending || decide.isPending;

  const toConfirm = data?.to_confirm ?? [];
  const waiting = toConfirm.map((job) => ({
    id: job.id,
    number: job.number,
    title: named(lang, job),
    sub: [
      pickField(lang, job, "assignee"),
      job.completed_at ? clock24(job.completed_at) : null,
      money(job.total),
    ]
      .filter(Boolean)
      .join(" · "),
    payment: paymentMark(t, job),
  }));
  const owedRows = owed.rows.map((job) => ({
    id: job.id,
    number: job.number,
    title: named(lang, job),
    amount: job.labels?.due_amount ?? money(job.due_amount),
    sub: [pickField(lang, job, "assignee"), sinceText(t, lang, job)].filter(Boolean).join(" · "),
  }));
  const first = me?.user ? pickField(lang, me.user, "name") : "";

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="home" hint={t("voice.hint.home")} />}>
      <Greeting
        greeting={t(greetKey(istHour()), { name: first })}
        line={pickLine(lang, brief.data?.line)}
      />
      <HomeHandsFree />
      {summary.isError && !data ? (
        <LoadFailed
          error={summary.error}
          onRetry={() => summary.refetch()}
          busy={summary.isFetching}
        />
      ) : null}
      {!data && !summary.isError ? <Loading /> : null}
      {data ? (
        <>
          <DayStrip
            cells={[
              { key: "done", label: t("gap.home.doneToday"), value: figures.done },
              {
                key: "earned",
                label: t("gap.home.earnedToday"),
                value: figures.earned,
                format: money,
              },
              {
                key: "pending",
                label: t("gap.home.pending"),
                value: owed.total,
                format: money,
              },
              { key: "approve", label: t("gap.home.waitingOk"), value: data.counts.to_confirm },
            ]}
          />
          {waiting.length > 0 ? (
            <WaitingCard
              rows={waiting}
              count={waiting.length}
              busy={anySaving}
              failed={
                confirm.isError
                  ? failure(confirm.error)
                  : confirmOne.isError
                    ? failure(confirmOne.error)
                    : null
              }
              onConfirmAll={() => confirm.mutate()}
              onConfirm={(jobId) => confirmOne.mutate(jobId)}
            />
          ) : null}
          {requests.map((request) => (
            <CostRequestCard
              key={request.updateId}
              request={{
                updateId: request.updateId,
                jobId: request.job.id,
                number: request.job.number,
                title: named(lang, request.job),
                said: pickLine(lang, request.text),
                meta:
                  t("m.home.costMeta", {
                    name: pickField(lang, request, "author"),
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
              onSendBack={() =>
                go(`/jobs/${request.job.id}`, { state: { decide: request.updateId, from: "home" } })
              }
            />
          ))}
          {owed.count > 0 && owed.total !== null ? (
            <OwedCard
              total={money(owed.total)}
              jobs={jobsCount(lang, owed.count)}
              rows={owedRows}
              onRemind={setRemindFor}
            />
          ) : null}
          <MButton variant="secondary" size="48" icon="list" to="/jobs">
            {t("m.home.allJobCards")}
          </MButton>
        </>
      ) : null}
      <BillSheet
        open={remindFor !== null}
        onClose={() => setRemindFor(null)}
        jobId={remindFor}
        kind="remind"
      />
    </MobileShell>
  );
}
