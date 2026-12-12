// /jobs/:id for a solo worker on a phone: the job details (money tiles, stamp, the timeline as one card, work area).
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useJob } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import { jobContext } from "@/features/job/details/index.ts";
import { LoadFailed, LoadingBlocks } from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { changeRows } from "../changeLog.js";
import { ChangesCard } from "./JobFormParts.jsx";
import { JobRow, JobRows, RowCount } from "./JobRows.jsx";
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

  const changes = changeRows(detail.log);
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
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        <span style={{ flex: 1 }} />
        {job.customer_id ? (
          <MIconButton
            to={`/customers/${job.customer_id}`}
            icon="user"
            label={t("gap.customer.title")}
            style={{ margin: "0", flex: "none" }}
          />
        ) : null}
      </div>
      <MobileJobDetails
        detail={detail}
        viewer={SOLO}
        onBill={setBill}
        onRemoved={() => navigate("/jobs", { replace: true })}
        extras={
          changes.length > 0 ? (
            <JobRows>
              <JobRow
                name="changes"
                icon="history"
                label={t("gap.pm.changes")}
                side={<RowCount n={changes.length} />}
              >
                <ChangesCard detail={detail} />
              </JobRow>
            </JobRows>
          ) : null
        }
      />
    </MobileShell>
  );
}
