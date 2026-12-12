import { HeardLine, JobSteps } from "@/features/job/parts/index.ts";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, weekdayDateShort } from "@/lib/format.js";

/** The steps of the job (money roles only) and the heard line (what was said, with its fields) at the top of a job page. */
// biome-ignore lint/suspicious/noExplicitAny: the JobDetail is a plain API object, read by field
export function JobOverview({ detail, showMoney }: { detail: any; showMoney: boolean }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang } = useLang();
  const { job } = detail;
  const total = Number(job.total) || 0;
  const fields = [
    { label: t("r3.job.heard.customer"), value: pickField(lang, job, "customer") },
    { label: t("r3.job.heard.work"), value: pickLine(lang, job.work) },
    { label: t("r3.job.heard.amount"), value: showMoney && total > 0 ? money(total) : "" },
  ].filter((f) => f.value);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {showMoney ? (
        <JobSteps
          loggedOn={weekdayDateShort(lang, job.created_at ?? job.at)}
          status={job.status}
          total={total}
          paid={Number(job.paid) || 0}
        />
      ) : null}
      <HeardLine timeline={detail.timeline ?? []} heardId={detail.heard_id} fields={fields} />
    </div>
  );
}
