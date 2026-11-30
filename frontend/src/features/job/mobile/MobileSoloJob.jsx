// /jobs/:id for a solo worker on a phone: imran-job.
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { MVisitRow } from "@/components/ts/m/MRowList.jsx";
import { useJob } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { LoadFailed, LoadingBlocks } from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dateTime, money, monthDay } from "@/lib/format.js";
import { changeRows } from "../changeLog.js";
import FieldEditSheet from "./FieldEditSheet.jsx";
import { jobEditRows, latestLine } from "./JobFields.jsx";
import { BillActions, ChangesCard, RemoveButton } from "./JobFormParts.jsx";
import { CHIP, JobHead, JobRow, JobRows, RowCount, WorkAndBillRows } from "./JobRows.jsx";

const BODY = { padding: "12px 16px 16px", gap: "12px" };
const ICON = { margin: "0", flex: "none" };
// The tappable customer name inside the title: it draws exactly as the title does.
const NAME_BUTTON = { display: "inline", textAlign: "inherit", font: "inherit", color: "inherit" };

const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};

/**
 * The sentence the job was first said in: the oldest live update that was said or typed. A row the app wrote beside it
 * (a parts cost, a payment) has no transcript of its own, only a made-up line, and is never "as said".
 */
function firstSaid(timeline) {
  for (let i = timeline.length - 1; i >= 0; i -= 1) {
    const item = timeline[i];
    if (!item.deleted_at && item.text && item.transcript?.trim()) return item.text;
  }
  return null;
}

/** One job of a solo worker: the head, then one list of rows that open in place (as said, finding, work, bill, changes, earlier jobs). */
export default function MobileSoloJob() {
  const t = useT();
  const { lang } = useLang();
  const pick = usePick();
  const { id } = useParams();
  const jobId = Number(id);
  const query = useJob(jobId);
  const [editing, setEditing] = useState(null);
  const [bill, setBill] = useState(null);
  const navigate = useNavigate();

  if (!Number.isInteger(jobId) || jobId <= 0) return <Navigate to="/jobs" replace />;
  const code = query.error?.code;
  if (code === "not_found" || code === "not_allowed") return <Navigate to="/jobs" replace />;

  const detail = query.data;
  const job = detail?.job;
  const customer = job?.customer ?? "";
  const hint = customer ? t("voice.hint.customer", { name: customer }) : t("voice.hint.job");
  const dock = <VoiceDock screen="job" jobId={jobId} hint={hint} />;

  if (!detail) {
    return (
      <MobileShell body={BODY} footer={dock}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        {query.isError ? (
          <LoadFailed error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <LoadingBlocks count={2} />
        )}
      </MobileShell>
    );
  }

  const timeline = detail.timeline ?? [];
  const started = timeline.length > 0 ? timeline[timeline.length - 1].at : job.at;
  const said = firstSaid(timeline);
  const work = latestLine(timeline, "work_done") ?? job.work;
  const status = STATUS[job.status];
  const earlier = detail.earlier ?? [];
  const title = [customer || t("reply.noCustomer"), job.place].filter(Boolean).join(" · ");

  return (
    <MobileShell
      body={BODY}
      footer={dock}
      overlay={
        <>
          {editing ? (
            <FieldEditSheet
              key={editing}
              job={job}
              field={editing}
              current={customer}
              subtitle={[title, work ? pick.line(work) : null].filter(Boolean).join(" · ")}
              onClose={() => setEditing(null)}
            />
          ) : null}
          <BillSheet
            open={Boolean(bill)}
            kind={bill ?? "bill"}
            jobId={jobId}
            onClose={() => setBill(null)}
          />
        </>
      }
    >
      <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
      <JobHead
        title={
          customer ? (
            <button
              type="button"
              className="kk-btn-reset"
              style={NAME_BUTTON}
              onClick={() => setEditing("customer")}
            >
              {title}
            </button>
          ) : (
            title
          )
        }
        actions={
          <>
            {job.customer_id ? (
              <Tip action text={t("help.customer")}>
                <MIconButton
                  to={`/customers/${job.customer_id}`}
                  icon="user"
                  label={t("gap.customer.title")}
                  style={ICON}
                />
              </Tip>
            ) : null}
            <BillActions job={job} onOpen={setBill} />
          </>
        }
        meta={dateTime(lang, started, { joiner: ", " })}
        chips={
          status ? (
            <MBadge tone={status.tone} icon={status.icon} style={CHIP}>
              {t(`status.${job.status}`)}
            </MBadge>
          ) : null
        }
      />
      <JobRows>
        {said ? (
          <JobRow name="said" icon="mic" label={t("m.solo.asSaid")} text={`“${pick.line(said)}”`} />
        ) : null}
        <WorkAndBillRows
          detail={detail}
          rows={jobEditRows({ t, line: pick.line, job, timeline })}
        />
        {changeRows(detail.log).length > 0 ? (
          <JobRow
            name="changes"
            icon="history"
            label={t("gap.pm.changes")}
            side={<RowCount n={changeRows(detail.log).length} />}
          >
            <ChangesCard detail={detail} />
          </JobRow>
        ) : null}
        {earlier.length > 0 ? (
          <JobRow
            name="earlier"
            icon="calendar"
            label={t("m.solo.earlierHere", { n: earlier.length })}
          >
            <div>
              {earlier.map((visit, index) => (
                <MVisitRow
                  key={visit.id}
                  first={index === 0}
                  date={monthDay(lang, visit.at)}
                  work={visit.work ?? ""}
                  amount={money(visit.amount)}
                />
              ))}
            </div>
          </JobRow>
        ) : null}
      </JobRows>
      <RemoveButton job={job} onRemoved={() => navigate("/jobs", { replace: true })} />
    </MobileShell>
  );
}
