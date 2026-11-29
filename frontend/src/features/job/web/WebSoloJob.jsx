// /jobs/:id for a solo worker on the web: the job's full page (fields, Bill with its breakdown, changes, actions).
// A customer with several jobs sends it to /customers/<id>?job=<job> (the pane); a lone job or no customer stays here.
import { Navigate, useParams } from "react-router-dom";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import SelectedJobCard from "@/features/customer/web/SelectedJobCard.jsx";
import ActionsCard from "@/features/job/web/ActionsCard.jsx";
import BillCard from "@/features/job/web/BillCard.jsx";
import ChangesCard from "@/features/job/web/ChangesCard.jsx";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { dateTime } from "@/lib/format.js";

/** The solo job address on the web. Props: none. */
export default function WebSoloJob() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const voice = useVoice();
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
  const jobId = detail ? detail.job.id : null;
  return (
    <WebShell>
      <WPageHead
        back={{ to: "/jobs", label: t("nav.jobs") }}
        title={
          detail
            ? customer.data
              ? pickField(lang, customer.data.customer, "name")
              : t("reply.noCustomer")
            : ""
        }
        subtitle={detail ? dateTime(lang, detail.job.at) : null}
      />
      <WColumns>
        <WMain>
          {detail && !waiting ? (
            <>
              <SelectedJobCard detail={detail} saved={voice.highlightJobId === detail.job.id} />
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
