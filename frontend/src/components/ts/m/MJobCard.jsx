// A shop job as a card that opens the job. Lifted from en-raju-jobs (jobs 141 and 139) and
// en-meena-overdue.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { dueText } from "@/lib/format.js";
import { MBadge } from "./MBadge.jsx";

const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "14px 16px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
  textDecoration: "none",
  color: "var(--ink)",
};
const HEAD = { display: "flex", alignItems: "baseline", gap: "10px" };
const NUMBER = {
  fontSize: "16px",
  fontWeight: "600",
  color: "var(--ink-muted)",
  fontVariantNumeric: "tabular-nums",
};
const TITLE = { fontSize: "18px", fontWeight: "600" };
const WORK = { fontSize: "16px", color: "var(--ink)" };
const META = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px 14px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const META_ITEM = { display: "inline-flex", alignItems: "center", gap: "6px" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "6px" };

// The status badge as drawn: tone and icon. The word is strings key "status.<status>".
const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};

/**
 * MJobCard({ job, to, state, now }): `job` is a JobSummary. A router Link to `to`
 * (default "/jobs/<job.id>") carrying `state`. Names stay in Latin script in both languages (as
 * the hi artboards draw them); the work line follows the screen language. The due day is shown
 * for every job that has one and is not completed; a late job also gets the Late badge after its
 * status badge. `now` (a Date) is for tests only.
 */
export function MJobCard({ job, to, state, now, ...rest }) {
  const t = useT();
  const { lang } = useLang();
  const title = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  const work = pickLine(lang, job.work);
  const due =
    job.due && job.status !== "completed" ? dueText(lang, job.due, now, { phrase: true }) : "";
  const status = STATUS[job.status];
  return (
    <Link
      {...rest}
      to={to ?? `/jobs/${job.id}`}
      state={state}
      data-job={job.id}
      data-status={job.status}
      data-late={job.overdue ? "true" : undefined}
      className="kk-hover-surface"
      style={CARD}
    >
      <div style={HEAD}>
        <span style={NUMBER}>{job.number}</span>
        {title ? <span style={TITLE}>{title}</span> : null}
      </div>
      {work ? <div style={WORK}>{work}</div> : null}
      {job.assignee || due ? (
        <div style={META}>
          {job.assignee ? (
            <span style={META_ITEM}>
              <Icon name="user" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
              {job.assignee}
            </span>
          ) : null}
          {due ? (
            <span style={META_ITEM}>
              <Icon name="calendar" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
              {due}
            </span>
          ) : null}
        </div>
      ) : null}
      {status || job.overdue ? (
        <div style={BADGES}>
          {status ? (
            <MBadge tone={status.tone} icon={status.icon}>
              {t(`status.${job.status}`)}
            </MBadge>
          ) : null}
          {job.overdue ? (
            <MBadge tone="danger" icon="triangle-alert">
              {t("status.late")}
            </MBadge>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}
