// /jobs/:id on the web for a team shop (en-web-raju-job141): the head with Previous and Next, the
// stat strip, the complaint, the Updates timeline, and in the side column the voice panel scoped to
// this job, the Bill and Changes cards, the Confirmed card and the Earlier visits.
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "@/api";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBackLink } from "@/components/ts/w/WBackLink.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { timelineOf } from "@/data/derive.js";
import { useJob } from "@/data/queries.js";
import ActionsCard from "@/features/job/web/ActionsCard.jsx";
import BillCard from "@/features/job/web/BillCard.jsx";
import { billModel } from "@/features/job/web/billModel.js";
import ChangesCard from "@/features/job/web/ChangesCard.jsx";
import {
  ConfirmedCard,
  EarlierVisitsCard,
  FailedLine,
  LoadingBlock,
  StatusBadge,
} from "@/features/job/web/jobParts.jsx";
import WebTimeline from "@/features/job/web/WebTimeline.jsx";
import { contextLabel } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { money, plateLabel, visitOrdinal, weekdayDateShort, whenShort } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const COMPLAINT_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const COMPLAINT_TEXT = { display: "flex", flexDirection: "column", gap: "2px" };
const COMPLAINT_META = { fontSize: "13px", color: "var(--ink-muted)" };
const COMPLAINT_LINE = { fontSize: "15px", fontWeight: "500" };
const NONE = "—";
const AMBER = { color: "#b45309" };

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
  const [removed, setRemoved] = useState({ id: null, shown: null });
  const removedShown = removed.id === jobId ? removed.shown : null;
  const today = useMemo(() => now ?? new Date(), [now]);
  const back = { to: backAddress(location), label: t("nav.jobCards") };

  // Not this shop's job (403) reads the same as no such job (404).
  const gone = query.error?.code === "not_found" || query.error?.code === "not_allowed";
  if (gone) return <Navigate to="/jobs" replace />;

  if (!detail) {
    return (
      <WebShell>
        <WBackLink to={back.to}>{back.label}</WBackLink>
        <WColumns>
          <WMain>
            {query.isError ? (
              <FailedLine onRetry={() => query.refetch()} />
            ) : (
              <LoadingBlock height={360} />
            )}
          </WMain>
          <WSide>
            <VoicePanel screen="job" jobId={jobId} />
          </WSide>
        </WColumns>
      </WebShell>
    );
  }

  const { job, neighbors, earlier = [] } = detail;
  // A total of 0 with nothing charged is "no amount yet": the strip says so.
  const bill = billModel(detail);
  const hasRemoved = (detail.timeline ?? []).some((item) => item.deleted_at);
  const showRemoved = removedShown ?? hasRemoved;
  const shownCount = timelineOf(detail, { showRemoved }).filter(
    (item) => item.kind !== "opened",
  ).length;
  const names = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  const sub = [
    plateLabel(job.plate_last4),
    job.visit_number ? visitOrdinal(lang, job.visit_number) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const opened = timelineOf(detail)[0]?.at ?? null;
  const complaint = pickLine(lang, job.complaint_t) || job.complaint;
  const context = contextLabel(
    t,
    { number: job.number, customer: job.customer, vehicle: job.vehicle },
    true,
  );
  const go = (to) => navigate(`/jobs/${to}`, { state: location.state });

  return (
    <WebShell>
      <WPageHead
        title={names}
        number={job.number}
        subtitle={sub || undefined}
        back={back}
        badges={
          <>
            <StatusBadge status={job.status} />
            {job.confirmed ? (
              <WBadge tone="success" icon="shield-check">
                {t("status.confirmed")}
              </WBadge>
            ) : null}
            {job.confirm?.state === "awaiting" ? (
              <Tip text={t("help.status.awaiting")}>
                <WBadge tone="primary" icon="shield-check">
                  {t("w.board.awaitingOk")}
                </WBadge>
              </Tip>
            ) : null}
            {job.is_repeat ? (
              <Tip text={t("help.status.repeat")}>
                <WBadge tone="neutral" icon="rotate-ccw">
                  {t("status.repeat")}
                </WBadge>
              </Tip>
            ) : null}
          </>
        }
        actions={
          <>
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
          </>
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile label={t("reply.fact.with")} value={job.assignee || NONE} small />
            <WStatDivider />
            <WStatTile
              label={t("reply.fact.due")}
              value={job.due ? weekdayDateShort(lang, job.due) : NONE}
              sub={job.visit_time ? t("gap.pw.visitAt", { time: job.visit_time }) : undefined}
              small
            />
            {showMoney ? (
              <>
                <WStatDivider />
                <WStatTile
                  label={t("w.job.total")}
                  value={bill.hasTotal ? money(job.total) : NONE}
                  sub={
                    !bill.hasTotal && job.amount_kind === "estimate" && job.estimate
                      ? t("gap.pw.estimateSub", { amount: money(job.estimate.amount) })
                      : undefined
                  }
                />
                <WStatDivider />
                <WStatTile
                  label={t("gap.pw.balanceDue")}
                  value={
                    bill.hasTotal ? (
                      <span style={bill.due > 0 ? AMBER : undefined}>{money(bill.due)}</span>
                    ) : (
                      NONE
                    )
                  }
                  sub={
                    bill.advance > 0
                      ? t("gap.pw.advanceSub", { amount: money(bill.advance) })
                      : undefined
                  }
                />
              </>
            ) : null}
          </WStatGroup>
          {complaint ? (
            <WCard pad="16px" gap="14px">
              <div style={COMPLAINT_ROW}>
                <Icon
                  name="triangle-alert"
                  size={18}
                  stroke="var(--ink-muted)"
                  strokeWidth={1.75}
                />
                <div style={COMPLAINT_TEXT}>
                  <span style={COMPLAINT_META}>
                    {t("w.job.complaintAt", { time: opened ? whenShort(lang, opened, today) : "" })}
                  </span>
                  <span style={COMPLAINT_LINE}>{complaint}</span>
                </div>
              </div>
            </WCard>
          ) : null}
          {showMoney ? <BillCard detail={detail} /> : null}
          <ChangesCard detail={detail} />
          <WCard pad="20px" gap="14px">
            <WCardHead
              title={t("w.job.updates")}
              subtitle={t("w.job.updatesSub")}
              action={
                hasRemoved ? (
                  <WButton
                    variant="ghost"
                    size={32}
                    icon="list"
                    aria-pressed={showRemoved ? "true" : "false"}
                    onClick={() => setRemoved({ id: jobId, shown: !showRemoved })}
                  >
                    {t("w.job.showRemoved")}
                  </WButton>
                ) : null
              }
            />
            {shownCount > 0 ? (
              <WebTimeline
                detail={detail}
                showRemoved={showRemoved}
                now={today}
                decider={decider}
              />
            ) : (
              <span style={COMPLAINT_META}>
                {hasRemoved && !showRemoved ? t("w.job.removedHidden") : t("w.job.noUpdates")}
              </span>
            )}
          </WCard>
        </WMain>
        <WSide>
          <VoicePanel screen="job" jobId={jobId} context={context} />
          <ActionsCard detail={detail} />
          {job.confirmed ? <ConfirmedCard job={job} /> : null}
          {earlier.length > 0 ? <EarlierVisitsCard earlier={earlier} /> : null}
        </WSide>
      </WColumns>
    </WebShell>
  );
}
