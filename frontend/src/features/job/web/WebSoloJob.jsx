// /jobs/:id for a solo worker on the web: the job details in the middle, and on the right the voice panel for this job,
// the quiet actions and the money card. A customer with several jobs sends it to /customers/<id>?job=<job> (the pane); a
// lone job or no customer stays here.
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { WBackLink } from "@/components/ts/w/WBackLink.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import { JobMain, JobRail, jobContext } from "@/features/job/details/index.ts";
import ChangesCard from "@/features/job/web/ChangesCard.jsx";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";

const LAYOUT = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 340px",
  gap: "20px",
  alignItems: "start",
};
const SOLO = { money: true, solo: true };

/** The solo job address on the web. Props: none. */
export default function WebSoloJob() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const query = useJob(id);
  const customerId = query.data?.job.customer_id ?? null;
  const customer = useCustomer(customerId);
  const code = query.error?.code;
  if (code === "not_found" || code === "not_allowed" || code === "bad_request") {
    return <Navigate to="/jobs" replace />;
  }
  const detail = query.data;
  // Several jobs open on their customer's page with this one in the pane; a lone job is this full page.
  if (customer.data && customer.data.jobs.length > 1) {
    return <Navigate to={`/customers/${customerId}?job=${detail.job.id}`} replace />;
  }
  const waiting = customerId !== null && customer.isPending && !customer.isError;
  const back = <WBackLink to="/jobs">{t("nav.jobs")}</WBackLink>;
  if (!detail || waiting) {
    return (
      <WebShell>
        {back}
        <div style={LAYOUT}>
          <div>
            {query.isError ? (
              <FailedLine error={query.error} onRetry={() => query.refetch()} />
            ) : (
              <LoadingBlock height={240} />
            )}
          </div>
          <div>
            <VoicePanel screen="job" jobId={Number(id)} />
          </div>
        </div>
      </WebShell>
    );
  }
  return (
    <WebShell>
      <div style={LAYOUT}>
        <JobMain
          detail={detail}
          viewer={SOLO}
          head={<div style={{ marginBottom: 16 }}>{back}</div>}
          extras={<ChangesCard detail={detail} />}
        />
        <JobRail
          detail={detail}
          viewer={SOLO}
          context={jobContext(detail, t, lang)}
          work={pickLine(lang, detail.job.work)}
          onDeleted={() => navigate("/jobs")}
        />
      </div>
    </WebShell>
  );
}
