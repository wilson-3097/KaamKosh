// /customers/:id on the web (en-web-imran-customer): the customer's head, the selected job (the
// newest, or ?job=<id>), all their jobs (a row selects a job), the voice panel with the customer as
// its context, and the totals card. Merge and rename open dialogs.
import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WIconButton } from "@/components/ts/w/WIconButton.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WMiniStat } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useCustomer, useJob } from "@/data/queries.js";
import { FailedLine, LoadingBlock, PayBadge } from "@/features/jobs/web/soloTable.jsx";
import { contextLabel } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { jobsCount, money, monthDay, monthYear } from "@/lib/format.js";
import { RenameDialog } from "./FieldEditor.jsx";
import MergeDialog from "./MergeDialog.jsx";
import SelectedJobCard from "./SelectedJobCard.jsx";

const STATS = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
};
const DATE_LINK = { color: "var(--ink)", textDecoration: "none" };

function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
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

  if (customerId === null) return <Navigate to="/jobs" replace />;
  const code = page.error?.code;
  if (code === "not_found" || code === "bad_request" || code === "not_allowed") {
    return <Navigate to="/jobs" replace />;
  }

  const otherCode = other.error?.code;
  const customer = page.data?.customer;
  const name = customer ? [customer.name, customer.place].filter(Boolean).join(" · ") : "";
  const context = customer
    ? contextLabel(t, { customer: customer.name, place: customer.place }, false)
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
  // The server's stats.pending counts a job marked received with nothing paid as owed; the rest of
  // the app counts by payment, so this card does too.
  const pendingMoney = jobs
    .filter((job) => job.payment !== "received")
    .reduce((sum, job) => sum + (job.due_amount ?? job.total ?? 0), 0);
  return (
    <WebShell>
      <WPageHead
        back={{ to: "/jobs", label: t("nav.jobs") }}
        title={name}
        subtitle={
          customer.since ? t("w.customer.since", { month: monthYear(lang, customer.since) }) : null
        }
        actions={
          <>
            {selected ? (
              <WIconButton label={t("w.customer.rename")} onClick={() => setDialog("rename")} />
            ) : null}
            <WButton variant="secondary" icon="users" onClick={() => setDialog("merge")}>
              {t("w.customer.merge")}
            </WButton>
          </>
        }
      />
      <WColumns>
        <WMain>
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
          <WCard pad="20px" gap="14px">
            <WCardHead
              title={t("w.customer.all")}
              subtitle={t("w.customer.allSub", { jobs: jobsCount(lang, jobs.length) })}
            />
            <WTableFrame>
              <WTable minWidth={560} label={t("w.customer.all")}>
                <WTHead>
                  <WTh>{t("w.customer.date")}</WTh>
                  <WTh>{t("w.solo.col.work")}</WTh>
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
                        <WTd highlight={on}>{pickLine(lang, job.work)}</WTd>
                        <WTd align="right" highlight={on}>
                          {money(job.total)}
                        </WTd>
                        <WTd highlight={on}>
                          <PayBadge payment={job.payment} />
                        </WTd>
                      </tr>
                    );
                  })}
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
        </WMain>
        <WSide>
          {panel}
          <WCard pad="16px" gap="14px">
            <WCardHead title={t("w.customer.from", { name: customer.name })} />
            <div style={STATS}>
              <WMiniStat label={t("w.solo.month.jobs")} value={stats.jobs} />
              <WMiniStat label={t("w.solo.month.earned")} value={money(stats.earned)} />
              <WMiniStat label={t("pay.pending")} value={money(pendingMoney)} />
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
