// /customers/:id on the web (approved mock F1, F1B, F2): on the left all the person's jobs by month (collapsible to a pill,
// Select for bulk delete), in the middle and on the right the selected job's details (?job=<id>, no reload). A customer with
// one job has no list: the page is the job, under a small customer header. Money is the middle pane's, never the list's.

import { useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { WPageHead } from "@/components/ts/w/WPage.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { useSession } from "@/session/index.jsx";
import { BulkConfirm } from "../BulkConfirm.tsx";
import { CustomerHead, NoJobsLeft, subLine } from "../list/CustomerHead.tsx";
import { LeftPane, ListPill } from "../list/LeftPane.tsx";
import { OwedBar } from "../list/OwedBar.tsx";
import { UndoToast } from "../list/UndoToast.tsx";
import { useBulkDelete } from "../list/useBulkDelete.ts";
import { useCollapsed } from "../list/useCollapsed.ts";
import { remindJob } from "../view.js";
import "../list/styles.js";
import JobPane from "./JobPane.tsx";

function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** The customer page of a solo worker. Props: none (the address says which customer and job). */
export default function WebCustomer() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const session = useSession();
  const [collapsed, setCollapsed] = useCollapsed();
  const [bill, setBill] = useState(false);
  const customerId = positive(id);
  const page = useCustomer(customerId);
  const jobs = page.data?.jobs ?? [];
  const asked = positive(params.get("job"));
  const selected =
    jobs.find((job) => job.id === asked) ??
    jobs.find((job) => job.payment !== "received" && job.due_amount > 0) ??
    jobs[0] ??
    null;
  const owner = session.me?.user?.role !== "technician";
  const bulk = useBulkDelete(customerId ?? 0, jobs, owner);

  if (customerId === null) return <Navigate to="/jobs" replace />;
  const code = page.error?.code;
  if (code === "not_found" || code === "bad_request" || code === "not_allowed") {
    return <Navigate to="/jobs" replace />;
  }
  const customer = page.data?.customer;
  if (!customer) {
    return (
      <WebShell>
        <WPageHead back={{ to: "/jobs", label: t("nav.jobs") }} title="" />
        {page.isError ? (
          <FailedLine error={page.error} onRetry={() => page.refetch()} />
        ) : (
          <LoadingBlock height={360} />
        )}
      </WebShell>
    );
  }

  const name = pickField(lang, customer, "name");
  const place = pickField(lang, customer, "place");
  const sub = subLine(t, place, jobs.length);
  const many = jobs.length > 1;
  const hidden = many && collapsed;
  const pick = (job) => setParams({ job: String(job.id) }, { replace: true });
  const toast = bulk.toast ? (
    <UndoToast
      text={bulk.toast.text}
      bad={bulk.toast.bad}
      onUndo={bulk.toast.undo ? bulk.undo : undefined}
    />
  ) : null;

  return (
    <WebShell>
      <WPageHead back={{ to: "/jobs", label: t("nav.jobs") }} title="" />
      {jobs.length === 0 ? (
        <>
          <NoJobsLeft name={name} onBack={() => navigate("/jobs")} />
          {toast}
        </>
      ) : (
        <>
          <div className={`cj-grid${many ? "" : " two"}${hidden ? " lc" : ""}`}>
            {many ? (
              <LeftPane
                name={name}
                phone={customer.phone}
                sub={sub}
                jobs={jobs}
                current={selected?.id ?? null}
                money={owner}
                bulk={bulk}
                onOpen={pick}
                onCollapse={() => setCollapsed(true)}
                inert={hidden}
                onRemind={owner ? () => setBill(true) : undefined}
              />
            ) : null}
            <SelectedJob
              key={selected.id}
              jobId={selected.id}
              owner={owner}
              phone={customer.phone}
              pill={
                hidden ? <ListPill count={jobs.length} onShow={() => setCollapsed(false)} /> : null
              }
              head={
                many ? null : (
                  <div style={{ marginBottom: 12 }}>
                    <CustomerHead name={name} phone={customer.phone} sub={sub} size={36} />
                    {owner ? (
                      <OwedBar name={name} jobs={jobs} onRemind={() => setBill(true)} />
                    ) : null}
                  </div>
                )
              }
              onDeleted={() => setParams({}, { replace: true })}
            />
          </div>
        </>
      )}
      <BillDialog
        open={bill}
        onClose={() => setBill(false)}
        jobId={remindJob(jobs)?.id ?? 0}
        kind="remind"
      />
      <BulkConfirm bulk={bulk} name={name} />
      {jobs.length === 0 ? null : toast}
    </WebShell>
  );
}

/** The selected job: its cards in the middle cell (the pill above them when the list is hidden); on the right the voice panel with Changes under it. */
function SelectedJob({ jobId, owner, phone, pill, head, onDeleted }) {
  const query = useJob(jobId);
  return (
    <JobPane
      jobId={jobId}
      detail={query.data}
      error={query.isError ? query.error : null}
      onRetry={() => query.refetch()}
      viewer={{ money: owner, solo: true }}
      phone={phone}
      head={
        <>
          {pill}
          {head}
        </>
      }
      onDeleted={onDeleted}
    />
  );
}
