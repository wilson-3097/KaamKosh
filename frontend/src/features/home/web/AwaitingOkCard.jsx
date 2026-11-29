// "Awaiting your OK" (en-web-meena-home): the completed jobs the manager has not confirmed, one
// row each with a tick box and an OK, and "OK all ({n})" for the ticked rows.
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useT } from "@/i18n/index.jsx";
import { clock24, money } from "@/lib/format.js";
import { EmptyLine, FailedLine } from "./homeParts.jsx";

const CHECKBOX = { width: "18px", height: "18px", accentColor: "var(--primary)" };

/** "Reddy ji · i20": the customer and the vehicle, whichever exist (Latin in both languages). */
function named(job) {
  return [job.customer, job.vehicle].filter(Boolean).join(" · ");
}

/** The payment mark of a row: Pending or Paid as drawn; part paid is not drawn (warning, as Pending). */
function Payment({ job, t }) {
  if (job.payment === "received") {
    return (
      <WBadge tone="success" icon="wallet">
        {t("pay.paid")}
      </WBadge>
    );
  }
  if (job.payment === "pending" || job.payment === "partial") {
    return (
      <WBadge tone="warning" icon="clock">
        {job.payment === "partial" ? t("pay.partial") : t("pay.pending")}
      </WBadge>
    );
  }
  return null;
}

/**
 * AwaitingOkCard({ jobs, ticked, onToggle, onOk, onOkAll, busy, busyId, failed })
 * jobs: the rows (newest number first). ticked: Set of the ticked job ids. onToggle(id),
 * onOk(id), onOkAll(): the actions. busy: a call is on its way (every button waits).
 * busyId: the row whose OK is on its way ("all" for OK all). failed: words of a failed call.
 */
export default function AwaitingOkCard({
  jobs,
  ticked,
  onToggle,
  onOk,
  onOkAll,
  busy,
  busyId,
  failed,
}) {
  const t = useT();
  const count = jobs.filter((job) => ticked.has(job.id)).length;
  return (
    <WCard>
      <WCardHead
        title={t("w.home.awaiting.title")}
        subtitle={t("w.home.awaiting.sub")}
        action={
          jobs.length > 0 ? (
            <WButton
              variant="primary"
              size={40}
              icon="check"
              disabled={busy || count === 0}
              busy={busyId === "all"}
              onClick={onOkAll}
            >
              {t("w.home.awaiting.okAll", { n: count })}
            </WButton>
          ) : null
        }
      />
      {jobs.length === 0 ? (
        <EmptyLine>{t("w.home.awaiting.empty")}</EmptyLine>
      ) : (
        <WTableFrame>
          <WTable minWidth={760} label={t("w.home.awaiting.table")}>
            <WTHead>
              <WTh />
              <WTh>{t("w.home.col.no")}</WTh>
              <WTh>{t("w.home.col.customerVehicle")}</WTh>
              <WTh>{t("w.home.col.doneBy")}</WTh>
              <WTh>{t("w.home.col.completed")}</WTh>
              <WTh align="right">{t("w.home.col.total")}</WTh>
              <WTh>{t("w.home.col.payment")}</WTh>
              <WTh align="right" />
            </WTHead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id} data-job={job.id}>
                  <WTd>
                    <input
                      type="checkbox"
                      checked={ticked.has(job.id)}
                      disabled={busy}
                      aria-label={t("w.home.select")}
                      style={CHECKBOX}
                      onChange={() => onToggle(job.id)}
                    />
                  </WTd>
                  <WTd>
                    <b>{job.number}</b>
                  </WTd>
                  <WTd>{named(job)}</WTd>
                  <WTd>{job.assignee ? <WPersonChip name={job.assignee} /> : null}</WTd>
                  <WTd>{job.completed_at ? clock24(job.completed_at) : ""}</WTd>
                  <WTd align="right">{money(job.total)}</WTd>
                  <WTd>
                    <Payment job={job} t={t} />
                  </WTd>
                  <WTd align="right">
                    <WButton
                      variant="secondary"
                      size={32}
                      icon="check"
                      disabled={busy}
                      busy={busyId === job.id}
                      onClick={() => onOk(job.id)}
                    >
                      {t("w.home.ok")}
                    </WButton>
                  </WTd>
                </tr>
              ))}
            </tbody>
          </WTable>
        </WTableFrame>
      )}
      {failed ? <FailedLine>{failed}</FailedLine> : null}
    </WCard>
  );
}
