// The phone's customer page (approved mock F5): the customer (avatar, name, place and job count), the jobs by month; a tap
// opens that job (?job=<id>, Back returns to the list). Select (the icon, or press and hold a job) starts bulk delete.
// A customer with one job has no list: the page is the job. The voice dock follows the open job.

import { lazy, Suspense, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { EmptyHint, SectionHead } from "@/components/ts/m/redesign/index.ts";
import { useCustomer, useJob } from "@/data/queries.js";
import { changeRows } from "@/features/job/changeLog.js";
import { Ico } from "@/features/job/details/Ico.tsx";
import { jobContext } from "@/features/job/details/index.ts";
import { ChangesCard } from "@/features/job/mobile/JobFormParts.jsx";
import { JobRow, JobRows, RowCount } from "@/features/job/mobile/JobRows.jsx";
import MobileJobDetails from "@/features/job/mobile/MobileJobDetails.tsx";
import { LoadFailed, LoadingBlocks } from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { useSession } from "@/session/index.jsx";
import { BulkConfirm } from "../BulkConfirm.tsx";
import { CustomerHead, subLine } from "../list/CustomerHead.tsx";
import { JobList } from "../list/JobList.tsx";
import { SelectBar } from "../list/SelectBar.tsx";
import { UndoToast } from "../list/UndoToast.tsx";
import { useBulkDelete } from "../list/useBulkDelete.ts";
import { UndoStrip } from "../SelectedJobCard.jsx";
import { useMarkReceived } from "../useMarkReceived.js";
import { remindJob } from "../view.js";
import {
  ActionTiles,
  CustomerHero,
  CustomerJobRows,
  jobsSay,
  MonthChart,
} from "./CustomerSections.tsx";
import { heroMoney } from "./heroData.ts";
import "../list/styles.js";

const BillSheet = lazy(() => import("@/features/bill/mobile/BillSheet.jsx"));
const BODY = { padding: "16px", gap: "14px" };

function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** The customer page on the phone. Props: none (the address says which customer, ?job which job). */
export default function MobileCustomer() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const customerId = positive(id);
  const page = useCustomer(customerId);
  const session = useSession();
  const owner = session.me?.user?.role !== "technician";
  const jobs = page.data?.jobs ?? [];
  const bulk = useBulkDelete(customerId ?? 0, jobs, owner);
  const [bill, setBill] = useState(null);
  const received = useMarkReceived();

  const code = page.error?.code;
  if (code === "not_found" || code === "bad_request" || code === "not_allowed") {
    return <Navigate to="/jobs" replace />;
  }
  if (page.isError && !page.data) {
    return (
      <MobileShell body={BODY}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        <LoadFailed error={page.error} onRetry={() => page.refetch()} />
      </MobileShell>
    );
  }
  if (!page.data) {
    return (
      <MobileShell body={BODY}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        <LoadingBlocks />
      </MobileShell>
    );
  }

  const { customer } = page.data;
  const name = pickField(lang, customer, "name");
  const sub = subLine(t, pickField(lang, customer, "place"), jobs.length);
  const asked = positive(params.get("job"));
  const open = jobs.find((job) => job.id === asked) ?? (jobs.length === 1 ? jobs[0] : null);
  const toast = bulk.toast ? (
    <UndoToast
      inline
      text={bulk.toast.text}
      bad={bulk.toast.bad}
      onUndo={bulk.toast.undo ? bulk.undo : undefined}
    />
  ) : null;

  if (open) {
    return (
      <OpenJob
        key={open.id}
        jobId={open.id}
        owner={owner}
        head={
          <CustomerHead
            className="cj-mhead"
            name={name}
            phone={customer.phone}
            sub={sub}
            size={36}
          />
        }
        back={
          jobs.length > 1 ? (
            <MBackLink to={`/customers/${customerId}`}>{t("cp.backTo", { name })}</MBackLink>
          ) : (
            <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
          )
        }
        bill={bill}
        setBill={setBill}
        onRemoved={() => (jobs.length > 1 ? setParams({}, { replace: true }) : null)}
        toast={toast}
      />
    );
  }

  const footer = (
    <>
      {bulk.selecting ? (
        <SelectBar
          inline
          count={bulk.selected.size}
          of={bulk.selectableCount}
          onAll={bulk.selectAll}
          onClear={bulk.clear}
          onCancel={bulk.cancel}
          onDelete={bulk.ask}
        />
      ) : null}
      {owner ? (
        <UndoStrip offer={received.offer} onUndo={received.undo} busy={received.busy} />
      ) : null}
      {toast}
      <VoiceDock screen="jobs" jobId={null} hint={t("gap.customer.hint", { name })} />
    </>
  );
  const aim = remindJob(jobs);
  const money = heroMoney(jobs);
  const overlay = (
    <Suspense fallback={null}>
      <BillSheet
        open={Boolean(bill) && Boolean(aim)}
        kind={bill ?? "bill"}
        jobId={aim?.id ?? 0}
        onClose={() => setBill(null)}
      />
    </Suspense>
  );
  const sectionHead = (title, say, extra) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <SectionHead title={title} speakText={say} speakLabel={t("rd.customer.read")} />
      </div>
      {extra}
    </div>
  );
  return (
    <MobileShell body={BODY} footer={footer} overlay={overlay}>
      <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
      <CustomerHero
        name={name}
        phone={customer.phone}
        sub={sub}
        jobs={jobs}
        owner={owner}
        onRemind={() => setBill("remind")}
      />
      {sectionHead(
        t("rd.customer.jobs"),
        jobs.length ? jobsSay(t, lang, jobs, owner) : undefined,
        bulk.allowed && jobs.length ? (
          <button
            type="button"
            className="jd-ic"
            aria-label={t("cp.select")}
            title={t("cp.select")}
            aria-pressed={bulk.selecting}
            onClick={() => (bulk.selecting ? bulk.cancel() : bulk.start())}
          >
            <Ico name="chk" />
          </button>
        ) : null,
      )}
      {jobs.length === 0 ? (
        <>
          <EmptyHint
            icon={<Icon name="package" size={22} strokeWidth={2} />}
            title={t("cp.empty", { name })}
            hint={t("cp.emptyNote")}
            sayPhrase={t("rd.customer.noJobsSay", { name })}
          />
          <button type="button" className="jd-btn pri" onClick={() => navigate("/jobs")}>
            {t("cp.emptyBack")}
          </button>
        </>
      ) : (
        <>
          {owner ? (
            <ActionTiles
              name={name}
              owed={money.owed > 0}
              busy={received.busy}
              onPay={() => {
                if (!aim) return;
                // Part paid: marking would take the whole bill and one Undo may undo another change, so ask on the job page.
                if (Number(aim.paid) > 0) setParams({ job: String(aim.id) });
                else received.mark(aim);
              }}
              onBill={() => setBill("bill")}
            />
          ) : null}
          {received.failed ? <p role="alert">{t("r3.customer.markFailed")}</p> : null}
          {bulk.selecting ? (
            <div className="cj-mlist cj-sel">
              <JobList
                jobs={jobs}
                current={null}
                selecting
                selected={bulk.selected}
                leaving={bulk.leaving}
                arrived={bulk.arrived}
                money={owner}
                amounts
                label={t("cp.list", { name })}
                onOpen={() => {}}
                onToggle={(job) => bulk.toggle(job.id)}
              />
            </div>
          ) : (
            <CustomerJobRows
              jobs={jobs}
              owner={owner}
              label={t("cp.list", { name })}
              onOpen={(job) => setParams({ job: String(job.id) })}
              onHold={bulk.allowed ? (job) => bulk.start(job.id) : undefined}
            />
          )}
          {owner ? <MonthChart jobs={jobs} name={name} /> : null}
        </>
      )}
      <BulkConfirm bulk={bulk} name={name} />
    </MobileShell>
  );
}

/** One open job: the shared phone job details under a back link and the small customer header; the dock speaks to this job. */
function OpenJob({ jobId, owner, head, back, bill, setBill, onRemoved, toast }) {
  const t = useT();
  const { lang } = useLang();
  const query = useJob(jobId);
  const detail = query.data;
  const hint = detail ? jobContext(detail, t, lang) : t("voice.hint.job");
  const dock = (
    <>
      {toast}
      <VoiceDock screen="job" jobId={jobId} hint={hint} />
    </>
  );
  if (!detail) {
    return (
      <MobileShell body={BODY} footer={dock}>
        {back}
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
        <Suspense fallback={null}>
          <BillSheet
            open={Boolean(bill)}
            kind={bill ?? "bill"}
            jobId={jobId}
            onClose={() => setBill(null)}
          />
        </Suspense>
      }
    >
      {back}
      {head}
      <MobileJobDetails
        detail={detail}
        viewer={{ money: owner, solo: true }}
        onBill={setBill}
        onRemoved={onRemoved}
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
