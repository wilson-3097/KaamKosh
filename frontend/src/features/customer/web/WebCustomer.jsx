// /customers/:id on the web (en-web-imran-customer): the customer's head, the selected job (the
// newest, or ?job=<id>), all their jobs (a row selects a job), the voice panel with the customer as
// its context, and the totals card. Merge and rename open dialogs.

import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WIconButton } from "@/components/ts/w/WIconButton.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import { FailedLine, LoadingBlock, PayBadge } from "@/features/jobs/web/soloTable.jsx";
import { contextLabel } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { groupMobile, money, monthDay, monthYear } from "@/lib/format.js";
import { customerProfit, isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";
import {
  changedNote,
  comingUp,
  comingUpDay,
  lastContactChange,
  owedOf,
  remindJob,
} from "../view.js";
import { ContactDialog, RenameDialog } from "./FieldEditor.jsx";
import MergeDialog from "./MergeDialog.jsx";
import SelectedJobCard from "./SelectedJobCard.jsx";

/** A few facts about this customer from their jobs: average and biggest bill, paid share, last visit. */
function insights(jobs, lang) {
  const billed = jobs.reduce((sum, job) => sum + (job.total ?? 0), 0);
  const priced = jobs.filter((job) => job.total > 0);
  const biggest = priced.reduce((top, job) => (job.total > (top?.total ?? 0) ? job : top), null);
  const rows = [];
  if (priced.length > 0)
    rows.push(["w.customer.avgJob", money(Math.round(billed / priced.length))]);
  if (biggest) rows.push(["w.customer.biggestJob", money(biggest.total)]);
  if (billed > 0)
    rows.push(["w.customer.paidShare", `${Math.round(((billed - owedOf(jobs)) / billed) * 100)}%`]);
  if (jobs[0]) rows.push(["w.customer.lastJob", monthDay(lang, jobs[0].at)]);
  return rows;
}

const BillDialog = lazy(() => import("@/features/bill/web/BillDialog.jsx"));

// en-gap-web-customer: the Details rows, the note, the Coming up line and the Actions pair.
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const ROW_LABEL = { width: "80px", color: "var(--ink-muted)" };
const ROW_VALUE = { flex: "1", fontWeight: "500" };
const MUTED = { color: "var(--ink-muted)", fontWeight: "400" };
const NOTE = {
  display: "inline-flex",
  alignItems: "flex-start",
  gap: "6px",
  fontSize: "13px",
  lineHeight: "1.4",
  color: "var(--ink-muted)",
};
const SOON = { display: "flex", alignItems: "center", gap: "12px", fontSize: "14px" };
const ACTIONS = { display: "flex", gap: "8px" };
const ACTION = { flex: "1" };
const DATE_LINK = { color: "var(--ink)", textDecoration: "none" };

function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** One Place or Phone row of the Details card. `value` empty draws "Not saved". */
function ContactRow({ label, value, onEdit }) {
  const t = useT();
  return (
    <div style={ROW}>
      <span style={ROW_LABEL}>{label}</span>
      <span style={ROW_VALUE}>
        {value ? value : <span style={MUTED}>{t("gap.customer.notSaved")}</span>}
      </span>
      <WButton
        variant="ghost"
        size={32}
        icon="pencil"
        aria-label={t("gap.customer.change", { field: label })}
        onClick={onEdit}
      />
    </div>
  );
}

/** The customer page of a solo worker. Props: none (the address says which customer and job). */
export default function WebCustomer() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const [params] = useSearchParams();
  const voice = useVoice();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null);
  const customerId = positive(id);
  const page = useCustomer(customerId);
  const jobs = page.data?.jobs ?? [];
  const asked = positive(params.get("job"));
  const selected = jobs.find((job) => job.id === asked) ?? jobs[0] ?? null;
  const latest = page.data?.latest ?? null;
  const isLatest = selected !== null && latest !== null && latest.job.id === selected.id;
  const other = useJob(selected && !isLatest ? selected.id : null);
  const detail = isLatest ? latest : (other.data ?? null);
  // A row opens that job in a pane over the right side; Escape or the X closes it.
  const opened = asked !== null && selected?.id === asked;
  const closeJob = () => navigate(`/customers/${customerId}`, { replace: true });
  // biome-ignore lint/correctness/useExhaustiveDependencies: closeJob is rebuilt each render and only navigates
  useEffect(() => {
    if (!opened) return;
    const onKey = (event) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !event.target.closest?.("input, textarea, select")
      )
        closeJob();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [opened]);

  if (customerId === null) return <Navigate to="/jobs" replace />;
  const code = page.error?.code;
  if (code === "not_found" || code === "bad_request" || code === "not_allowed") {
    return <Navigate to="/jobs" replace />;
  }

  const otherCode = other.error?.code;
  const customer = page.data?.customer;
  const name = customer ? pickField(lang, customer, "name") : "";
  const context = customer
    ? contextLabel(t, { customer: name, place: customer.place }, false)
    : null;
  const panel = (
    <VoicePanel screen={selected ? "job" : "jobs"} jobId={selected?.id ?? null} context={context} />
  );

  if (!customer) {
    return (
      <WebShell>
        <WPageHead back={{ to: "/jobs", label: t("nav.jobs") }} title="" />
        <WColumns>
          <WMain>
            {page.isError ? (
              <FailedLine onRetry={() => page.refetch()} />
            ) : (
              <LoadingBlock height={360} />
            )}
          </WMain>
          <WSide>{panel}</WSide>
        </WColumns>
      </WebShell>
    );
  }

  const stats = page.data.stats;
  const place = pickField(lang, customer, "place");
  const phone = customer.phone ? groupMobile(customer.phone) : "";
  const newest = jobs[0] ?? null;
  const change = lastContactChange(customer, latest?.log);
  const note = change ? changedNote(lang, change) : null;
  const soon = comingUp(jobs);
  const kept = customerProfit(jobs);
  const remind = remindJob(jobs);
  return (
    <WebShell>
      <WPageHead
        back={{ to: "/jobs", label: t("nav.jobs") }}
        title={name}
        subtitle={
          customer.since ? t("w.customer.since", { month: monthYear(lang, customer.since) }) : null
        }
        actions={
          selected ? (
            <WIconButton label={t("w.customer.rename")} onClick={() => setDialog("rename")} />
          ) : null
        }
      />
      <WColumns>
        <WMain>
          <WCard pad="20px" gap="6px">
            <WCardHead title={t("gap.customer.details")} />
            <ContactRow
              label={t("gap.customer.place")}
              value={place}
              onEdit={() => newest && setDialog("place")}
            />
            <ContactRow
              label={t("gap.customer.phone")}
              value={phone}
              onEdit={() => newest && setDialog("phone")}
            />
            {note ? (
              <span style={NOTE}>
                <Icon name="pencil" size={16} stroke="var(--ink-muted)" strokeWidth={2} />
                <span>{t(note.key, note.vars)}</span>
              </span>
            ) : null}
          </WCard>
          <WStatGroup>
            <WStatTile label={t("gap.customer.jobs")} value={stats.jobs} />
            <WStatDivider />
            <WStatTile label={t("gap.customer.earned")} value={money(stats.earned)} />
            <WStatDivider />
            <WStatTile label={t("gap.customer.stillDue")} value={money(owedOf(jobs))} />
            {kept === null ? null : (
              <>
                <WStatDivider />
                <WStatTile
                  label={t(profitKey(kept, "job.profit", "job.loss"))}
                  value={
                    <span style={isLoss(kept) ? { color: LOSS_COLOR } : undefined}>
                      {profitMoney(kept)}
                    </span>
                  }
                />
              </>
            )}
          </WStatGroup>
          {jobs.length > 0 ? (
            <WCard pad="20px" gap="6px">
              <WCardHead title={t("w.customer.insights")} />
              {insights(jobs, lang).map(([key, value]) => (
                <div key={key} style={ROW}>
                  <span style={{ ...ROW_LABEL, width: "160px" }}>{t(key)}</span>
                  <span style={ROW_VALUE}>{value}</span>
                </div>
              ))}
            </WCard>
          ) : null}
          {soon.length > 0 ? (
            <WCard pad="20px" gap="14px">
              <WCardHead title={t("gap.customer.comingUp")} />
              {soon.map((job) => (
                <div key={job.id} style={SOON}>
                  {job.visit_time ? (
                    <WBadge tone="info" icon="clock">
                      {t("gap.customer.visit", { time: job.visit_time })}
                    </WBadge>
                  ) : null}
                  <span style={{ fontWeight: "500" }}>{comingUpDay(lang, job)}</span>
                  <span style={{ color: "var(--ink-muted)" }}>{pickLine(lang, job.work)}</span>
                </div>
              ))}
            </WCard>
          ) : null}
          <WCard pad="20px" gap="14px">
            <WCardHead title={t("gap.customer.jobsHere")} />
            <WTableFrame>
              <WTable minWidth={560} label={t("gap.customer.jobsHere")}>
                <WTHead>
                  <WTh>{t("w.customer.date")}</WTh>
                  <WTh>{t("gap.customer.col.visit")}</WTh>
                  <WTh>{t("gap.customer.col.work")}</WTh>
                  <WTh align="right">{t("w.solo.col.amount")}</WTh>
                  <WTh>{t("w.solo.col.payment")}</WTh>
                </WTHead>
                <tbody>
                  {jobs.map((job) => {
                    const on = selected?.id === job.id;
                    return (
                      <tr
                        key={job.id}
                        data-job={job.id}
                        onClick={() => navigate(`?job=${job.id}`)}
                        style={{ cursor: "pointer" }}
                      >
                        <WTd highlight={on}>
                          <Link
                            to={`?job=${job.id}`}
                            aria-current={on ? "true" : undefined}
                            style={DATE_LINK}
                          >
                            {monthDay(lang, job.at)}
                          </Link>
                        </WTd>
                        <WTd highlight={on}>{job.visit_time ?? "—"}</WTd>
                        <WTd highlight={on}>{pickLine(lang, job.work)}</WTd>
                        <WTd align="right" highlight={on}>
                          {money(job.total)}
                        </WTd>
                        <WTd highlight={on}>
                          <PayBadge payment={job.payment ?? (job.total > 0 ? "pending" : null)} />
                        </WTd>
                      </tr>
                    );
                  })}
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
          {opened ? (
            <>
              <div
                aria-hidden="true"
                onClick={closeJob}
                style={{
                  position: "fixed",
                  inset: 0,
                  background: "rgba(16,16,16,0.28)",
                  zIndex: 40,
                }}
              />
              <aside
                aria-label={t("w.customer.selected")}
                style={{
                  position: "fixed",
                  top: 0,
                  right: 0,
                  bottom: 0,
                  width: "min(560px, 100vw)",
                  background: "var(--surface, #fff)",
                  zIndex: 41,
                  overflowY: "auto",
                  padding: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <WIconButton icon="x" label={t("w.customer.close")} onClick={closeJob} />
                </div>
                {detail ? (
                  <SelectedJobCard
                    key={detail.job.id}
                    detail={detail}
                    saved={voice.highlightJobId === detail.job.id}
                  />
                ) : selected === null ? null : other.isError ? (
                  otherCode === "not_found" || otherCode === "not_allowed" ? (
                    <Navigate to={`/customers/${customerId}`} replace />
                  ) : (
                    <FailedLine onRetry={() => other.refetch()} />
                  )
                ) : (
                  <LoadingBlock height={240} />
                )}
              </aside>
            </>
          ) : null}
        </WMain>
        <WSide>
          {panel}
          <WCard pad="20px" gap="10px">
            <WCardHead title={t("gap.customer.actions")} />
            <div style={ACTIONS}>
              <WButton
                variant="secondary"
                icon="users"
                style={ACTION}
                onClick={() => setDialog("merge")}
              >
                {t("w.customer.merge")}
              </WButton>
              <WButton
                variant="secondary"
                icon="clock"
                style={ACTION}
                disabled={!remind}
                onClick={() => setDialog("remind")}
              >
                {t("gap.customer.remind")}
              </WButton>
            </div>
          </WCard>
        </WSide>
      </WColumns>
      {dialog === "merge" ? (
        <MergeDialog
          open
          onClose={() => setDialog(null)}
          customer={{ id: customer.id, name: customer.name }}
        />
      ) : null}
      {dialog === "place" || dialog === "phone" ? (
        <ContactDialog
          open
          onClose={() => setDialog(null)}
          jobId={newest.id}
          field={dialog}
          current={dialog === "phone" ? (customer.phone ?? "") : (customer.place ?? "")}
        />
      ) : null}
      {dialog === "remind" && remind ? (
        <Suspense fallback={null}>
          <BillDialog open onClose={() => setDialog(null)} jobId={remind.id} kind="remind" />
        </Suspense>
      ) : null}
      {dialog === "rename" && selected ? (
        <RenameDialog
          open
          onClose={() => setDialog(null)}
          jobId={selected.id}
          name={customer.name}
        />
      ) : null}
    </WebShell>
  );
}
