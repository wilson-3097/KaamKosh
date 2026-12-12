// The "With you" card of a technician's job cards page (en-web-raju-jobs): the open jobs that are
// with the signed-in person, and the note that assignment is information, not a lock.
import { Link } from "react-router-dom";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { StatusBadge } from "@/features/job/web/jobParts.jsx";
import { useT } from "@/i18n/index.jsx";
import { useRowOpen } from "./useRowOpen.ts";

const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  cursor: "pointer",
};
const NUMBER = { fontSize: "14px", fontWeight: "600", color: "var(--ink-muted)" };
const NAME = { flex: "1", fontSize: "14px", fontWeight: "500" };
const NAME_LINK = { color: "var(--ink)", textDecoration: "none" };
// Not drawn: the line of a technician with no job assigned.
const EMPTY = { fontSize: "14px", color: "var(--ink-muted)" };

/** WithYouCard({ jobs, from }): jobs from withYou(); `from` is the list address (Back link). */
export default function WithYouCard({ jobs, from }) {
  const t = useT();
  const open = useRowOpen(from);
  return (
    <WCard pad="20px" gap="8px">
      <WCardHead title={t("w.shop.withYou")} />
      {jobs.length === 0 ? (
        <span style={EMPTY}>{t("w.shop.withYou.empty")}</span>
      ) : (
        <div>
          {jobs.map((job) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: a mouse shortcut; the name Link inside is the keyboard way in
            // biome-ignore lint/a11y/useKeyWithClickEvents: same
            <div
              key={job.id}
              data-job={job.id}
              className="kk-hover-surface"
              onClick={open(job.id)}
              style={ROW}
            >
              <span style={NUMBER}>{job.number}</span>
              <span style={NAME}>
                <Link to={`/jobs/${job.id}`} state={{ from }} style={NAME_LINK}>
                  {[job.customer, job.vehicle].filter(Boolean).join(" · ")}
                </Link>
              </span>
              <StatusBadge status={job.status} />
            </div>
          ))}
        </div>
      )}
    </WCard>
  );
}
