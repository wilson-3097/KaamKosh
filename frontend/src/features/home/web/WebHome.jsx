// The manager's Home on the web (web-meena-home, web-meena-cost): today, four counts, what waits
// for an OK, the cost requests, and in the side column the voice panel, the money owed and the
// team's day. The reason menu of a refused cost request is local state (web-meena-cost).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/api";
import { IconButton } from "@/components/ts/r3/index.ts";
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import { KEYS } from "@/data/keys.js";
import { useBrief, usePendingCostRequests, useSummary } from "@/data/queries.js";
import TeamTodayCard from "@/features/team/web/TeamTodayCard.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { jobsCount, money, weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { greetKey, istHour, useDayFigures, useOwed } from "../gapShared.js";
import AwaitingOkCard from "./AwaitingOkCard.jsx";
import CostRequestsCard from "./CostRequestsCard.jsx";
import { FigureStrip, failedWords, LoadFailed, LoadingBlock } from "./homeParts.jsx";
import OwedCard from "./OwedCard.jsx";
import TodayStrip from "./TodayStrip.jsx";

/** /home for a manager on a wide screen. */
export default function WebHome() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const voice = useVoice();
  const queryClient = useQueryClient();
  const summary = useSummary();
  const data = summary.data;
  const { requests, ...requestState } = usePendingCostRequests(data?.tiles?.open);
  const brief = useBrief();
  const figures = useDayFigures();
  const owed = useOwed();
  const costCard = useRef(null);
  const go = useNavigate();

  // Every box starts ticked; this holds the ones the person cleared.
  const [cleared, setCleared] = useState(() => new Set());
  const [menuFor, setMenuFor] = useState(null);

  const awaiting = [...(data?.to_confirm ?? [])].sort((a, b) => b.number - a.number);
  const ticked = new Set(awaiting.filter((job) => !cleared.has(job.id)).map((job) => job.id));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: KEYS.summary });
    queryClient.invalidateQueries({ queryKey: KEYS.jobs });
  };
  // present() shows the answer with Undo and reads the lists again.
  const confirm = useMutation({
    mutationFn: async (ids) => {
      if (ids === "all") return api.confirmAll();
      let last = null;
      for (const id of ids) last = await api.confirmJob(id);
      return last;
    },
    onSuccess: (response) => voice.present(response),
    onError: refresh,
  });
  const decide = useMutation({
    mutationFn: ({ updateId, decision, reason }) => api.decide(updateId, { decision, reason }),
    onSuccess: (response) => voice.present(response),
    // The refused row leaves the list and No was disabled: keep the keyboard in the card.
    onSettled: () => {
      if (document.activeElement === document.body) {
        costCard.current?.focus({ preventScroll: true });
      }
    },
  });
  const saving = confirm.isPending || decide.isPending;

  const toggle = (id) =>
    setCleared((now) => {
      const next = new Set(now);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // All ticked is the API's "confirm everything"; otherwise the ticked ones one by one.
  const okAll = () => {
    if (ticked.size === awaiting.length) confirm.mutate("all");
    else confirm.mutate(awaiting.filter((job) => ticked.has(job.id)).map((job) => job.id));
  };
  const refuse = (updateId, reason) => {
    setMenuFor(null);
    decide.mutate({ updateId, decision: "no", reason });
  };

  const counts = data?.counts;
  const confirming = confirm.isPending
    ? confirm.variables === "all" || confirm.variables.length > 1
      ? "all"
      : confirm.variables[0]
    : null;

  return (
    <WebShell>
      <WColumns>
        <WMain>
          <TodayStrip
            title={t(greetKey(istHour()), { name: pickField(lang, me?.user, "name") })}
            line={[weekdayDate(lang, new Date()), pickLine(lang, brief.data?.line)]
              .filter(Boolean)
              .join(". ")}
            actions={
              <IconButton
                icon="file-text"
                aria-label={t("w.home.allJobCards")}
                onClick={() => go("/jobs")}
              />
            }
          />
          {summary.isError && !data ? (
            <LoadFailed
              error={summary.error}
              onRetry={() => summary.refetch()}
              busy={summary.isFetching}
            />
          ) : null}
          {!data && !summary.isError ? <LoadingBlock rows={4} /> : null}
          {data ? (
            <>
              <FigureStrip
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
                    sub: t("gap.home.sub.pending", { jobs: jobsCount(lang, owed.count) }),
                    to: "/jobs?payment=due&sort=due_high",
                  },
                  { key: "approve", label: t("gap.home.waitingOk"), value: counts.to_confirm },
                ]}
              />
              <AwaitingOkCard
                jobs={awaiting}
                ticked={ticked}
                onToggle={toggle}
                onOk={(id) => confirm.mutate([id])}
                onOkAll={okAll}
                busy={saving}
                busyId={confirming}
                failed={confirm.isError ? failedWords(t, confirm.error) : null}
              />
              <CostRequestsCard
                requests={requests}
                loading={requestState.loading}
                loadFailed={requestState.failed}
                retrying={requestState.fetching}
                onRetry={requestState.retry}
                cardRef={costCard}
                menuFor={menuFor}
                onMenu={setMenuFor}
                onApprove={(updateId) => decide.mutate({ updateId, decision: "yes" })}
                onRefuse={refuse}
                busy={saving}
                failedId={decide.isError ? decide.variables.updateId : null}
                failed={decide.isError ? failedWords(t, decide.error) : null}
              />
              <OwedCard />
            </>
          ) : null}
        </WMain>
        <WSide>
          <VoicePanel screen="home" />
          <TeamTodayCard />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
