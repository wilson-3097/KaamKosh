// /jobs/:id for a solo worker on the web: the redesign's job cards in the middle (JobPane), and on the right the voice panel for this job
// with Changes under it. A customer with several jobs sends it to /customers/<id>?job=<job> (the pane); a
// lone job or no customer stays here.
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { WBackLink } from "@/components/ts/w/WBackLink.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import JobPane from "@/features/customer/web/JobPane.tsx";
import { useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";

const SOLO = { money: true, solo: true };

/** The solo job address on the web. Props: none. */
export default function WebSoloJob() {
  const t = useT();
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
  return (
    <WebShell>
      <div className="cj-grid two">
        <JobPane
          jobId={Number(id)}
          detail={waiting ? undefined : detail}
          error={query.isError ? query.error : null}
          onRetry={() => query.refetch()}
          viewer={SOLO}
          phone={customer.data?.customer.phone ?? null}
          head={<div style={{ marginBottom: 16 }}>{back}</div>}
          onDeleted={() => navigate("/jobs")}
        />
      </div>
    </WebShell>
  );
}
