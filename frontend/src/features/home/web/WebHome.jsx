// The manager's Home on the web (web-meena-home, web-meena-cost): today, four counts, what waits
// for an OK, the cost requests, and in the side column the voice panel, the money owed and the
// team's day. The reason menu of a refused cost request is local state (web-meena-cost).
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api } from "@/api";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { KEYS } from "@/data/keys.js";
import { usePendingCostRequests, useSummary } from "@/data/queries.js";
import TeamTodayCard from "@/features/team/web/TeamTodayCard.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import AwaitingOkCard from "./AwaitingOkCard.jsx";
import CostRequestsCard from "./CostRequestsCard.jsx";
import { failedWords, LoadFailed, LoadingBlock } from "./homeParts.jsx";
import ManagerPendingCard from "./ManagerPendingCard.jsx";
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
  const requests = usePendingCostRequests(data?.tiles?.open);
  // FOUNDATION: usePendingCostRequests hides loading and errors
  // Same keys and fetchers as the hook, so react-query reads each job once.
  const requestState = useQueries({
    queries: (data?.tiles?.open ?? []).map((job) => ({
      queryKey: KEYS.job(job.id),
      queryFn: () => api.job(job.id),
    })),
    combine: (results) => ({
      loading: results.some((r) => r.isPending),
      failed: results.some((r) => r.isError && !r.data),
      fetching: results.some((r) => r.isFetching),
      retry: () => {
        for (const r of results) if (r.isError) r.refetch();
      },
    }),
  });
  const costCard = useRef(null);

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
      <WPageHead
        title={t("nav.home")}
        subtitle={`${me?.shop?.name ?? ""} · ${weekdayDate(lang, new Date())}`}
        actions={
          <WButton variant="secondary" size={40} icon="list" to="/jobs">
            {t("w.home.allJobCards")}
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          {summary.isError && !data ? (
            <LoadFailed onRetry={() => summary.refetch()} busy={summary.isFetching} />
          ) : null}
          {!data && !summary.isError ? <LoadingBlock rows={4} /> : null}
          {data ? (
            <>
              <TodayStrip line={pickLine(lang, data.today?.line)} />
              <WStatGroup>
                <WStatTile
                  label={t("w.home.tile.open")}
                  value={counts.open}
                  sub={t("w.home.sub.open")}
                  icon="list"
                  tone="info"
                  to="/jobs?view=table&filter=open"
                />
                <WStatDivider />
                <WStatTile
                  label={t("status.late")}
                  value={counts.overdue}
                  sub={t("w.home.sub.late")}
                  icon="triangle-alert"
                  tone="danger"
                  to="/jobs?view=table&filter=late"
                />
                <WStatDivider />
                <WStatTile
                  label={t("status.waiting_parts")}
                  value={counts.waiting_parts}
                  sub={t("w.home.sub.parts")}
                  icon="package"
                  tone="warning"
                  to="/jobs?view=table&filter=waiting_parts"
                />
                <WStatDivider />
                <WStatTile
                  label={t("w.home.tile.awaiting")}
                  value={counts.to_confirm}
                  sub={t("w.home.sub.awaiting")}
                  icon="shield-check"
                  tone="primary"
                />
              </WStatGroup>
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
            </>
          ) : null}
        </WMain>
        <WSide>
          <VoicePanel screen="home" />
          <ManagerPendingCard />
          <TeamTodayCard />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
