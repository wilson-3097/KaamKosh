// The solo worker's jobs table (en-web-imran-jobs) and the small parts the other U8 files share:
// the payment badge, the loading block and the load failure line.

import { Link, useNavigate } from "react-router-dom";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WGroupRow, WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import RowDelete, { useCanDelete } from "@/features/job/web/RowDelete.jsx";
import { PAY_TIP } from "@/features/jobs/payTip.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { clock24, dayHeader, money } from "@/lib/format.js";
import ProfitLine from "../ProfitLine.jsx";

const TIME = { color: "var(--ink-muted)" };
const NAME_LINK = { color: "var(--ink)", fontWeight: "500", textDecoration: "none" };
const ROW = { cursor: "pointer" };
const AMOUNT = { fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const MUTED = { color: "var(--ink-muted)" };
// Not drawn: the failure line, as ARCHITECTURE 10.18 words it for the web (14px, triangle-alert 16).
const FAILED = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
// Not drawn: a still block of the shape of what is loading.
const BLOCK = { borderRadius: "8px", background: "var(--surface-subtle)" };

const PAY_BADGE = {
  received: { tone: "success", icon: "wallet", key: "pay.paid" },
  pending: { tone: "warning", icon: "clock", key: "pay.pending" },
  partial: { tone: "warning", icon: "clock", key: "pay.partial" },
};

/** The mark of how a job was paid: Paid, Pending, or Part paid; nothing for a job with no payment. */
export function PayBadge({ payment }) {
  const t = useT();
  const look = PAY_BADGE[payment];
  if (!look) return null;
  return (
    <Tip text={t(PAY_TIP[payment])}>
      <WBadge tone={look.tone} icon={look.icon}>
        {t(look.key)}
      </WBadge>
    </Tip>
  );
}

/** A still block where content is loading (role="status", nothing pulses). */
export function LoadingBlock({ height = 120 }) {
  return <div role="status" aria-busy="true" style={{ ...BLOCK, height: `${height}px` }} />;
}

/** "Could not load this." and a Retry, when a read failed and there is nothing to show. */
export function FailedLine({ onRetry }) {
  const t = useT();
  return (
    <div role="alert" style={FAILED}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={2} />
      {t("err.notLoaded")}
      <WButton variant="secondary" size={32} onClick={onRetry}>
        {t("action.retry")}
      </WButton>
    </div>
  );
}

/** The words under a control that did not work: no network, or try again. */
export function failedWords(error, t) {
  return error?.code === "network" ? t("err.network") : t("err.tryAgain");
}

/**
 * Where a job opens: its own page when it has no customer or the customer has just this one job; else the customer's
 * page with the job in the pane. `counts` is how many jobs of each customer the list shows; the pages themselves send
 * a job to the right place when the list only shows some of a customer's jobs.
 */
const jobPath = (job, counts) =>
  job.customer_id && counts.get(job.customer_id) > 1
    ? `/customers/${job.customer_id}?job=${job.id}`
    : `/jobs/${job.id}`;

/** The customer cell: the name (or "No customer") as a link to the job. */
function CustomerCell({ job, saved, counts }) {
  const t = useT();
  return (
    <>
      <Link to={jobPath(job, counts)} style={NAME_LINK}>
        {job.customer || <span style={MUTED}>{t("reply.noCustomer")}</span>}
      </Link>
      {saved ? (
        <>
          {" "}
          <WBadge tone="primary" icon="check">
            {t("w.solo.justSaved")}
          </WBadge>
        </>
      ) : null}
    </>
  );
}

/**
 * SoloTable({ days, now, highlightId })
 * days: the output of soloDays(): [{ day, jobs }]. highlightId: the job whose row is tinted and
 * carries "Just saved" (the job the open reply is about).
 */
export function SoloTable({ days, now, highlightId = null }) {
  const t = useT();
  const { lang } = useLang();
  const navigate = useNavigate();
  const canDelete = useCanDelete();
  const counts = new Map();
  for (const group of days)
    for (const job of group.jobs)
      counts.set(job.customer_id, (counts.get(job.customer_id) ?? 0) + 1);
  // The whole row opens the job; the name link inside still works for the keyboard and a new tab.
  const open = (job) => (event) => {
    if (event.target.closest("a, button")) return;
    navigate(jobPath(job, counts));
  };
  return (
    <WTableFrame>
      <WTable minWidth={720} label={t("nav.jobs")}>
        <WTHead>
          <WTh>{t("w.solo.col.time")}</WTh>
          <WTh>{t("w.solo.col.customer")}</WTh>
          <WTh>{t("w.solo.col.work")}</WTh>
          <WTh align="right">{t("w.solo.col.amount")}</WTh>
          <WTh>{t("w.solo.col.payment")}</WTh>
          {canDelete ? <WTh align="right" /> : null}
        </WTHead>
        <tbody>
          {days.flatMap((group) => [
            <WGroupRow key={`day-${group.day}`} colSpan={canDelete ? 6 : 5}>
              {dayHeader(lang, group.day, now)}
            </WGroupRow>,
            ...group.jobs.map((job) => {
              const saved = highlightId !== null && job.id === highlightId;
              return (
                <tr key={job.id} data-job={job.id} onClick={open(job)} style={ROW}>
                  <WTd highlight={saved}>
                    <span style={TIME}>{clock24(job.at)}</span>
                  </WTd>
                  <WTd highlight={saved}>
                    <CustomerCell job={job} saved={saved} counts={counts} />
                  </WTd>
                  <WTd highlight={saved}>{pickLine(lang, job.work)}</WTd>
                  <WTd align="right" highlight={saved}>
                    <span style={AMOUNT}>{money(job.total)}</span>
                    <ProfitLine job={job} />
                  </WTd>
                  <WTd highlight={saved}>
                    <PayBadge payment={job.payment} />
                  </WTd>
                  {canDelete ? (
                    <WTd align="right" highlight={saved}>
                      <RowDelete job={job} />
                    </WTd>
                  ) : null}
                </tr>
              );
            }),
          ])}
        </tbody>
      </WTable>
    </WTableFrame>
  );
}
