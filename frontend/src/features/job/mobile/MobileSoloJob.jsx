// /jobs/:id for a solo worker on a phone: imran-job.
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { MFieldRow, MRowList, MVisitRow } from "@/components/ts/m/MRowList.jsx";
import { PageTitle24, SectionTitle17 } from "@/components/ts/m/MTitles.jsx";
import { useJob } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import {
  AsSaidBox,
  LoadFailed,
  LoadingBlocks,
  PayBadge,
} from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dateTime, money, monthDay } from "@/lib/format.js";
import FieldEditSheet from "./FieldEditSheet.jsx";
import { jobEditRows, latestLine } from "./JobFields.jsx";
import { BillActions, BillCard, ChangesCard, RemoveButton } from "./JobFormParts.jsx";

const BODY = { padding: "16px", gap: "12px" };
// en-imran-job: the title and the time under it.
const TITLE_BLOCK = { display: "flex", flexDirection: "column", gap: "6px" };
// The name, with the customer's page as an icon on its right.
const TITLE_ROW = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
};
const ICON = { width: "44px", height: "44px", margin: "-6px -6px -6px 0", flex: "none" };
const WHEN = { fontSize: "15px", color: "var(--ink-muted)" };
// The time and the two badges on one wrapping line.
const BADGES = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };
// The tappable customer name inside the title: it draws exactly as the title does.
const NAME_BUTTON = { display: "inline", textAlign: "inherit" };

const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};

/** The sentence the job was first said in: the oldest live update that has words. */
function firstSaid(timeline) {
  for (let i = timeline.length - 1; i >= 0; i -= 1) {
    const item = timeline[i];
    if (!item.deleted_at && item.text) return item.text;
  }
  return null;
}

/** One job of a solo worker: badges, the sentence as said, four fields, earlier jobs. */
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
      <div style={TITLE_BLOCK}>
        <div style={TITLE_ROW}>
          <PageTitle24>
            {customer ? (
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
            )}
          </PageTitle24>
          {job.customer_id ? (
            <MIconButton
              to={`/customers/${job.customer_id}`}
              icon="user"
              label={t("gap.customer.title")}
              title={t("gap.customer.title")}
              style={ICON}
            />
          ) : null}
        </div>
        <div style={BADGES}>
          <span style={WHEN}>{dateTime(lang, started, { joiner: ", " })}</span>
          {status ? (
            <MBadge tone={status.tone} icon={status.icon}>
              {t(`status.${job.status}`)}
            </MBadge>
          ) : null}
          <PayBadge payment={job.payment} />
        </div>
      </div>
      {said ? <AsSaidBox>{pick.line(said)}</AsSaidBox> : null}
      <MRowList pad="4">
        {jobEditRows({ t, line: pick.line, job, timeline }).map((row, index) => (
          <MFieldRow key={row.key} label={row.label} first={index === 0} data-field={row.key}>
            {row.node}
          </MFieldRow>
        ))}
      </MRowList>
      <BillCard detail={detail} />
      <BillActions job={job} onOpen={setBill} />
      <ChangesCard detail={detail} />
      {earlier.length > 0 ? (
        <>
          <SectionTitle17 top="4">{t("m.solo.earlierHere", { n: earlier.length })}</SectionTitle17>
          <MRowList pad="2">
            {earlier.map((visit, index) => (
              <MVisitRow
                key={visit.id}
                first={index === 0}
                date={monthDay(lang, visit.at)}
                work={visit.work ?? ""}
                amount={money(visit.amount)}
              />
            ))}
          </MRowList>
        </>
      ) : null}
      <RemoveButton job={job} onRemoved={() => navigate("/jobs", { replace: true })} />
    </MobileShell>
  );
}
