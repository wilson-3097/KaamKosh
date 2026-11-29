// /jobs/:id for a solo worker on the web: there is no job page, the customer page shows the job.
// A job with a customer redirects to /customers/<id>?job=<job>; a job with no customer shows the
// "Selected job" card alone under a Jobs back link (ARCHITECTURE 10.13).
import { Navigate, useParams } from "react-router-dom";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { useJob } from "@/data/queries.js";
import SelectedJobCard from "@/features/customer/web/SelectedJobCard.jsx";
import ActionsCard from "@/features/job/web/ActionsCard.jsx";
import BillCard from "@/features/job/web/BillCard.jsx";
import ChangesCard from "@/features/job/web/ChangesCard.jsx";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { dateTime } from "@/lib/format.js";

/** The solo job address on the web. Props: none. */
export default function WebSoloJob() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const voice = useVoice();
  const query = useJob(id);
  const code = query.error?.code;
  if (code === "not_found" || code === "not_allowed" || code === "bad_request") {
    return <Navigate to="/jobs" replace />;
  }
  const detail = query.data;
  if (detail?.job.customer_id) {
    return <Navigate to={`/customers/${detail.job.customer_id}?job=${detail.job.id}`} replace />;
  }
  const jobId = detail ? detail.job.id : null;
  return (
    <WebShell>
      <WPageHead
        back={{ to: "/jobs", label: t("nav.jobs") }}
        title={detail ? t("reply.noCustomer") : ""}
        subtitle={detail ? dateTime(lang, detail.job.at) : null}
      />
      <WColumns>
        <WMain>
          {detail ? (
            <>
              <SelectedJobCard
                detail={detail}
                saved={voice.highlightJobId === detail.job.id}
                hideBreakdown
              />
              <BillCard detail={detail} />
              <ChangesCard detail={detail} />
            </>
          ) : query.isError ? (
            <FailedLine onRetry={() => query.refetch()} />
          ) : (
            <LoadingBlock height={240} />
          )}
        </WMain>
        <WSide>
          <VoicePanel screen={jobId ? "job" : "jobs"} jobId={jobId} />
          {detail ? <ActionsCard detail={detail} /> : null}
        </WSide>
      </WColumns>
    </WebShell>
  );
}
