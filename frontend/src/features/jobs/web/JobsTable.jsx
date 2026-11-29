// The job cards table of a team shop (en-web-raju-jobs, en-web-salim-history, en-web-meena-late):
// number, customer and vehicle (a link to the job), the complaint or latest update, who has it,
// the due day (red when late) and the status badges. One row can be tinted (the job a history
// answer is about).
import { Link, useNavigate } from "react-router-dom";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { LateBadge, StatusBadge } from "@/features/job/web/jobParts.jsx";
import RowDelete, { useCanDelete } from "@/features/job/web/RowDelete.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { dueText, plateLabel } from "@/lib/format.js";

const ROW = { cursor: "pointer" };
const NUMBER = { fontWeight: "600", color: "var(--ink-muted)", fontVariantNumeric: "tabular-nums" };
const NAMES = { display: "flex", flexDirection: "column" };
const NAME = { fontWeight: "500" };
const NAME_LINK = { color: "var(--ink)", textDecoration: "none" };
const PLATE = { fontSize: "13px", color: "var(--ink-muted)" };
const OVERDUE = { color: "var(--danger-text)", fontWeight: "500" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "4px" };

/**
 * JobsTable({ jobs, now, highlightId, from })
 * `from`: the address of this list (path and search), handed to the job page as router state so
 * its Back link returns here. `highlightId`: the row to tint.
 */
export default function JobsTable({ jobs, now, highlightId = null, from }) {
  const t = useT();
  const { lang } = useLang();
  const navigate = useNavigate();
  const canDelete = useCanDelete();
  // The whole row opens the job; the name link inside still works for the keyboard and a new tab.
  const open = (job) => (event) => {
    if (event.target.closest("a, button")) return;
    navigate(`/jobs/${job.id}`, { state: { from } });
  };
  return (
    <WTableFrame>
      <WTable minWidth={900} label={t("nav.jobCards")}>
        <WTHead>
          <WTh>{t("w.shop.col.no")}</WTh>
          <WTh>{t("w.shop.col.customer")}</WTh>
          <WTh>{t("w.shop.col.complaint")}</WTh>
          <WTh>{t("reply.fact.with")}</WTh>
          <WTh>{t("reply.fact.due")}</WTh>
          <WTh>{t("reply.fact.status")}</WTh>
          {canDelete ? <WTh align="right" /> : null}
        </WTHead>
        <tbody>
          {jobs.map((job) => {
            const hit = job.id === highlightId;
            const names = [job.customer, job.vehicle].filter(Boolean).join(" · ");
            const plate = plateLabel(job.plate_last4);
            return (
              <tr
                key={job.id}
                data-job={job.id}
                data-highlight={hit ? "" : undefined}
                onClick={open(job)}
                style={ROW}
              >
                <WTd highlight={hit}>
                  <span style={NUMBER}>{job.number}</span>
                </WTd>
                <WTd highlight={hit}>
                  <div style={NAMES}>
                    <span style={NAME}>
                      <Link to={`/jobs/${job.id}`} state={{ from }} style={NAME_LINK}>
                        {names}
                      </Link>
                    </span>
                    {plate ? <span style={PLATE}>{plate}</span> : null}
                  </div>
                </WTd>
                <WTd highlight={hit}>{pickLine(lang, job.work)}</WTd>
                <WTd highlight={hit}>
                  {job.assignee ? <WPersonChip name={job.assignee} /> : null}
                </WTd>
                <WTd highlight={hit}>
                  {job.due ? (
                    job.overdue ? (
                      <span style={OVERDUE}>{dueText(lang, job.due, now, { short: true })}</span>
                    ) : (
                      dueText(lang, job.due, now, { short: true })
                    )
                  ) : null}
                </WTd>
                <WTd highlight={hit}>
                  <div style={BADGES}>
                    <StatusBadge status={job.status} />
                    {job.overdue ? <LateBadge /> : null}
                  </div>
                </WTd>
                {canDelete ? (
                  <WTd align="right" highlight={hit}>
                    <RowDelete job={job} />
                  </WTd>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </WTable>
    </WTableFrame>
  );
}
