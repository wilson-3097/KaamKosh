// /jobs/:id for a solo worker on a phone: imran-job.
import { useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { MFieldRow, MRowList, MVisitRow } from "@/components/ts/m/MRowList.jsx";
import { PageTitle24, SectionTitle17 } from "@/components/ts/m/MTitles.jsx";
import { useJob } from "@/data/queries.js";
import {
  AsSaidBox,
  LoadFailed,
  LoadingBlocks,
  PayBadge,
} from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { clock24, money, monthDay, weekdayDate } from "@/lib/format.js";
import FieldEditSheet from "./FieldEditSheet.jsx";

const BODY = { padding: "20px", gap: "12px" };
// en-imran-job: the title and the time under it.
const TITLE_BLOCK = { display: "flex", flexDirection: "column", gap: "4px" };
const WHEN = { fontSize: "16px", color: "var(--ink-muted)" };
// en-imran-job: the two badges side by side.
const BADGES = { display: "flex", gap: "8px" };
// en-imran-job: a field value with its pencil.
const EDITABLE = { display: "flex", alignItems: "center", gap: "8px" };
const EDITABLE_TEXT = { flex: "1" };
// The tappable customer name inside the title: it draws exactly as the title does.
const NAME_BUTTON = { display: "inline", textAlign: "inherit" };

const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};
const PAY_KEY = {
  received: "pay.received",
  pending: "pay.pending",
  partial: "pay.partial",
};
const NONE = "—";

/** The newest line of one kind among the live updates (the timeline comes newest first). */
function latestLine(timeline, kind) {
  for (const item of timeline) {
    if (item.deleted_at) continue;
    const line = item[`${kind}_t`] ?? (item[kind] ? { hi: item[kind], en: item[kind] } : null);
    if (line) return line;
  }
  return null;
}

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
  const { openTyping } = useVoice();
  const query = useJob(jobId);
  const [editing, setEditing] = useState(null);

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
  const finding = latestLine(timeline, "diagnosis");
  const work = latestLine(timeline, "work_done") ?? job.work;
  const status = STATUS[job.status];
  const earlier = detail.earlier ?? [];
  const value = (text, onClick) => (
    <span style={EDITABLE}>
      <span style={EDITABLE_TEXT}>{text}</span>
      <MIconButton label={t("m.solo.edit")} onClick={onClick} />
    </span>
  );
  const title = [customer || t("reply.noCustomer"), job.place].filter(Boolean).join(" · ");

  return (
    <MobileShell
      body={BODY}
      footer={dock}
      overlay={
        editing ? (
          <FieldEditSheet
            key={editing}
            job={job}
            field={editing}
            current={editing === "amount" ? String(job.total) : customer}
            onClose={() => setEditing(null)}
          />
        ) : null
      }
    >
      <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
      <div style={TITLE_BLOCK}>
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
        {/* FOUNDATION: dateTime() joins date and time with " · " but en-imran-job draws "Sat, Nov 28, 11:40" */}
        <span style={WHEN}>{`${weekdayDate(lang, started)}, ${clock24(started)}`}</span>
      </div>
      <div style={BADGES}>
        {status ? (
          <MBadge tone={status.tone} icon={status.icon}>
            {t(`status.${job.status}`)}
          </MBadge>
        ) : null}
        <PayBadge payment={job.payment} />
      </div>
      {said ? <AsSaidBox>{pick.line(said)}</AsSaidBox> : null}
      <MRowList pad="4">
        <MFieldRow label={t("reply.fact.finding")} first>
          {value(finding ? pick.line(finding) : NONE, openTyping)}
        </MFieldRow>
        <MFieldRow label={t("reply.fact.work")}>
          {value(work ? pick.line(work) : NONE, openTyping)}
        </MFieldRow>
        <MFieldRow label={t("reply.fact.amount")}>
          {value(job.total > 0 ? money(job.total) : NONE, () => setEditing("amount"))}
        </MFieldRow>
        <MFieldRow label={t("reply.fact.payment")}>
          {value(PAY_KEY[job.payment] ? t(PAY_KEY[job.payment]) : NONE, openTyping)}
        </MFieldRow>
      </MRowList>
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
    </MobileShell>
  );
}
