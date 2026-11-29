// "Pending money" for a manager (en-web-meena-home): everything not yet paid, any month, as one
// figure and one row per job. The rows are as drawn: number, customer and vehicle, amount.
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { pendingOf } from "@/data/derive.js";
import { useJobs } from "@/data/queries.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { jobsCount, money } from "@/lib/format.js";
import { EmptyLine, LoadFailed, LoadingBlock } from "./homeParts.jsx";

const BIG = { fontSize: "28px", lineHeight: "34px", fontWeight: "600" };
const BIG_SUFFIX = { fontSize: "14px", fontWeight: "400", color: "var(--ink-muted)" };
const ROW = {
  display: "flex",
  gap: "10px",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const NUMBER = { color: "var(--ink-muted)" };
const WHO = { flex: "1" };
const AMOUNT = { fontWeight: "600" };

/** The money still owed to the shop, from the job list (`payment` decides, never the amounts). */
export default function ManagerPendingCard() {
  const t = useT();
  const { lang } = useLang();
  const jobs = useJobs();
  const owed = pendingOf(jobs.data?.jobs ?? []);
  return (
    <WCard pad="20px" gap="8px">
      <WCardHead title={t("w.home.pending.title")} />
      {jobs.data ? (
        <>
          {owed.count > 0 ? (
            <span style={BIG}>
              {`${money(owed.total)} `}
              <span style={BIG_SUFFIX}>{`· ${jobsCount(lang, owed.count)}`}</span>
            </span>
          ) : (
            <EmptyLine>{t("w.home.pending.empty")}</EmptyLine>
          )}
          <div>
            {owed.jobs.map((job) => (
              <div key={job.id} style={ROW} data-pending={job.id}>
                <span style={NUMBER}>{job.number}</span>
                <span style={WHO}>{[job.customer, job.vehicle].filter(Boolean).join(" · ")}</span>
                <span style={AMOUNT}>{money(job.total)}</span>
              </div>
            ))}
          </div>
        </>
      ) : jobs.isError ? (
        <LoadFailed onRetry={() => jobs.refetch()} busy={jobs.isFetching} />
      ) : (
        <LoadingBlock rows={3} />
      )}
    </WCard>
  );
}
