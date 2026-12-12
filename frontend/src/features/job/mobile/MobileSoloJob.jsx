// /jobs/:id for a solo worker on a phone: the job details (money tiles, stamp, the timeline as one card, work area).
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { BackLink } from "@/components/ts/m/redesign/index.ts";
import { useCustomer, useJob } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { jobContext } from "@/features/job/details/index.ts";
import { LoadFailed, LoadingBlocks } from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { ChangesSection } from "./ChangesSection.tsx";
import MobileJobDetails from "./MobileJobDetails.tsx";

const BODY = { padding: "12px 16px 16px", gap: "12px" };
const SOLO = { money: true, solo: true };

/** One job of a solo worker. */
export default function MobileSoloJob() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const jobId = Number(id);
  const query = useJob(jobId);
  const cid = query.data?.job?.customer_id ?? null;
  const customer = useCustomer(cid);
  const [bill, setBill] = useState(null);
  const navigate = useNavigate();

  if (!Number.isInteger(jobId) || jobId <= 0) return <Navigate to="/jobs" replace />;
  const code = query.error?.code;
  if (code === "not_found" || code === "not_allowed") return <Navigate to="/jobs" replace />;

  const detail = query.data;
  const job = detail?.job;
  const hint = detail ? jobContext(detail, t, lang) : t("voice.hint.job");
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

  // Back goes to the customer when there is a list of their jobs to land on; a one-job customer's page is this job.
  const many = (customer.data?.jobs?.length ?? 0) > 1;
  const back = many ? (
    <BackLink to={`/customers/${job.customer_id}`}>{pickField(lang, job, "customer")}</BackLink>
  ) : (
    <BackLink to="/jobs">{t("nav.jobs")}</BackLink>
  );
  return (
    <MobileShell
      body={BODY}
      footer={dock}
      overlay={
        <BillSheet
          open={Boolean(bill)}
          kind={bill ?? "bill"}
          jobId={jobId}
          onClose={() => setBill(null)}
        />
      }
    >
      <MobileJobDetails
        detail={detail}
        viewer={SOLO}
        back={back}
        onBill={setBill}
        onRemoved={() => navigate("/jobs", { replace: true })}
        changes={<ChangesSection detail={detail} />}
      />
    </MobileShell>
  );
}
