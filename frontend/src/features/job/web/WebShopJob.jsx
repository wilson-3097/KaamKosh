// /jobs/:id on the web for a team shop: the job details (money tiles, stamp, one timeline rail, work area) in the middle
// and, on the right, the voice panel scoped to this job, the quiet actions and the money card. A manager also gets
// the waiting cost requests, Confirm job and Assign; a technician sees no money.
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "@/api";
import { WBackLink } from "@/components/ts/w/WBackLink.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { useJob } from "@/data/queries.js";
import { JobMain, JobRail, jobContext } from "@/features/job/details/index.ts";
import ChangesCard from "@/features/job/web/ChangesCard.jsx";
import {
  ConfirmedCard,
  EarlierVisitsCard,
  FailedLine,
  LoadingBlock,
} from "@/features/job/web/jobParts.jsx";
import TeamActions from "@/features/job/web/TeamActions.jsx";
import WebTimeline from "@/features/job/web/WebTimeline.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { useSession } from "@/session/index.jsx";

const HEAD = { display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" };
const LAYOUT = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 340px",
  gap: "20px",
  alignItems: "start",
};

/** The page the Back link returns to: the list as it was (tab and search), else the list. */
function backAddress(location) {
  const from = location.state?.from;
  return typeof from === "string" && from.startsWith("/jobs") ? from : "/jobs";
}

/**
 * WebShopJob({ now })
 * `now` (a Date) is for tests; the page reads the clock when it is not given.
 */
export default function WebShopJob({ now }) {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const jobId = Number(id);
  const navigate = useNavigate();
  const location = useLocation();
  const query = useJob(jobId);
  const detail = query.data;
  const { me } = useSession();
  // the shop's money is not a technician's
  const showMoney = me?.user?.role !== "technician";
  const { present } = useVoice();
  const [menuFor, setMenuFor] = useState(null);
  const decide = useMutation({
    mutationFn: ({ updateId, body }) => api.decide(updateId, body),
    onSuccess: (response) => {
      setMenuFor(null);
      present(response);
    },
  });
  const decider =
    me?.user?.role === "manager"
      ? (item) => ({
          busy: decide.isPending,
          menuOpen: menuFor === item.id,
          toggleMenu: () => setMenuFor(menuFor === item.id ? null : item.id),
          closeMenu: () => setMenuFor(null),
          approve: () => decide.mutate({ updateId: item.id, body: { decision: "yes" } }),
          refuse: (reason) =>
            decide.mutate({ updateId: item.id, body: { decision: "no", reason } }),
        })
      : null;
  const today = useMemo(() => now ?? new Date(), [now]);
  const back = { to: backAddress(location), label: t("nav.jobCards") };

  // Not this shop's job (403) reads the same as no such job (404).
  const gone = query.error?.code === "not_found" || query.error?.code === "not_allowed";
  if (gone) return <Navigate to="/jobs" replace />;

  if (!detail) {
    return (
      <WebShell>
        <WBackLink to={back.to}>{back.label}</WBackLink>
        <div style={LAYOUT}>
          <div>
            {query.isError ? (
              <FailedLine error={query.error} onRetry={() => query.refetch()} />
            ) : (
              <LoadingBlock height={360} />
            )}
          </div>
          <div>
            <VoicePanel screen="job" jobId={jobId} />
          </div>
        </div>
      </WebShell>
    );
  }

  const { job, neighbors, earlier = [] } = detail;
  const viewer = { money: showMoney, solo: false };
  const context = jobContext(detail, t, lang);
  const pending = (detail.timeline ?? []).filter(
    (item) => item.kind === "cost_request" && item.decision == null && !item.deleted_at,
  );
  const go = (to) => navigate(`/jobs/${to}`, { state: location.state });
  const head = (
    <div style={HEAD}>
      <WBackLink to={back.to}>{back.label}</WBackLink>
      <span style={{ flex: 1 }} />
      <WButton
        variant="secondary"
        size={40}
        icon="chevron-left"
        disabled={!neighbors?.prev_id}
        onClick={() => go(neighbors.prev_id)}
      >
        {t("w.job.previous")}
      </WButton>
      <WButton
        variant="secondary"
        size={40}
        icon="chevron-right"
        disabled={!neighbors?.next_id}
        onClick={() => go(neighbors.next_id)}
      >
        {t("w.job.next")}
      </WButton>
    </div>
  );
  const extras = (
    <>
      {decider && pending.length > 0 ? (
        <WCard pad="20px" gap="14px">
          <WCardHead title={t("jd.rail.costReq")} />
          <WebTimeline
            detail={{ ...detail, timeline: pending }}
            showRemoved={false}
            now={today}
            decider={decider}
          />
        </WCard>
      ) : null}
      <ChangesCard detail={detail} />
      {job.confirmed ? <ConfirmedCard job={job} /> : null}
      {earlier.length > 0 ? <EarlierVisitsCard earlier={earlier} /> : null}
    </>
  );

  return (
    <WebShell>
      <div style={LAYOUT}>
        <JobMain detail={detail} viewer={viewer} head={head} extras={extras} now={today} />
        <JobRail
          detail={detail}
          viewer={viewer}
          context={context}
          work={pickLine(lang, job.work)}
          onDeleted={() => navigate("/jobs")}
          extras={<TeamActions job={job} />}
        />
      </div>
    </WebShell>
  );
}
