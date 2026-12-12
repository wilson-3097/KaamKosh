// The selected job of the customer page, on the web pane and the phone sheet: what was heard, the four steps,
// the bill, My cost (parts, profit) and the money still to collect. Send / Remind open the existing bill dialog; the
// server sends nothing. "Mark received" holds an Undo for 10 s (useMarkReceived, held by the page).
import { useNavigate } from "react-router-dom";
import { IconButton } from "@/components/ts/r3/index.ts";
import { useJob } from "@/data/queries.js";
import { CostParts, HeardLine, JobSteps } from "@/features/job/parts/index.ts";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, monthDay, weekdayDate } from "@/lib/format.js";
import { payState } from "./view.js";

const COL_HEAD = {
  fontSize: "13px",
  fontWeight: 700,
  color: "var(--ink-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  marginBottom: "6px",
};
const LINE = { display: "flex", justifyContent: "space-between", gap: "12px", padding: "6px 0" };

/** The "Received ₹x. Undo" strip: shown while the 10 s window is open. */
export function UndoStrip({ offer, onUndo, busy }) {
  const t = useT();
  if (!offer) return null;
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "10px 14px",
        borderRadius: "12px",
        background: "var(--ok-soft)",
        color: "var(--ok)",
        fontWeight: 600,
      }}
    >
      <span style={{ flex: 1 }}>
        {t("r3.job.toastReceived", { who: offer.who, amount: money(offer.amount) })}
        <span style={{ display: "block", fontWeight: 400, fontSize: "13px" }}>
          {t("r3.job.undo10")}
        </span>
      </span>
      <button
        type="button"
        onClick={onUndo}
        disabled={busy}
        style={{
          height: "36px",
          padding: "0 14px",
          borderRadius: "999px",
          border: "1px solid currentColor",
          background: "transparent",
          color: "inherit",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        {t("action.undo")}
      </button>
    </div>
  );
}

/**
 * SelectedJobCard({ jobId, summary, owner, wide, received, onDialog, billOpen, onBill })
 * jobId: the job to show. summary: its row on the customer page (the head draws from it while the job loads).
 * owner: false for a technician, who sees no money. wide: three columns (web) or one (phone).
 * received: the useMarkReceived() value. onDialog("bill" | "remind"): open the bill dialog.
 * onBill: web only, toggles the full bill under the pane; the phone links to the job's own page.
 */
export default function SelectedJobCard({
  jobId,
  summary,
  owner = true,
  wide = false,
  received,
  onDialog,
  billOpen = false,
  onBill,
}) {
  const t = useT();
  const { lang } = useLang();
  const navigate = useNavigate();
  const query = useJob(jobId);
  const detail = query.data;
  const job = detail?.job ?? summary;
  if (!job) return null;
  if (!detail && query.isError)
    return <FailedLine error={query.error} onRetry={() => query.refetch()} />;
  if (!detail) return <LoadingBlock height={wide ? 360 : 240} />;

  const state = payState(job);
  const left = Math.max(0, (job.total ?? 0) - (job.paid ?? 0));
  const day = weekdayDate(lang, job.created_at || job.at);
  // A cost said as one total has no rows: the part of job.cost the rows do not cover shows as "Parts bought",
  // so the pane agrees with the profit on the slip.
  const rest = (job.cost ?? 0) - detail.cost_items.reduce((sum, row) => sum + row.amount, 0);
  const costItems =
    rest > 0
      ? [{ id: -1, description: t("r3.myCost.bought"), amount: rest }, ...detail.cost_items]
      : detail.cost_items;
  const work = pickLine(lang, job.work);
  const fields = owner
    ? [
        { label: t("gap.customer.title"), value: job.customer ?? "" },
        { label: t("gap.customer.col.work"), value: work },
        ...(job.total > 0 ? [{ label: t("reply.fact.amount"), value: money(job.total) }] : []),
        ...(job.paid > 0 ? [{ label: t("pay.received"), value: money(job.paid) }] : []),
        ...(job.cost > 0 ? [{ label: t("w.customer.partsCost"), value: money(job.cost) }] : []),
      ]
    : [{ label: t("gap.customer.col.work"), value: work }];
  const mine = received?.offer?.jobId === job.id;
  const owed = owner && left > 0;

  // The paid and left lines are the pay column's: not said twice.
  const bill =
    job.total > 0 ? (
      <div>
        <div style={COL_HEAD}>{t("r3.customer.bill")}</div>
        <div style={LINE}>
          <span>{work}</span>
          <b>{money(job.total)}</b>
        </div>
      </div>
    ) : null;

  const pay =
    job.total > 0 ? (
      <div>
        <div style={COL_HEAD}>{t(left > 0 ? "r3.job.leftToCollect" : "r3.job.received")}</div>
        <div
          style={{
            fontSize: "32px",
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            color: left > 0 ? "inherit" : "var(--ok)",
          }}
        >
          {money(left > 0 ? left : job.total)}
        </div>
        <div
          aria-hidden="true"
          style={{
            height: "6px",
            borderRadius: "3px",
            background: "var(--paper-3)",
            margin: "8px 0",
          }}
        >
          <div
            style={{
              height: "100%",
              borderRadius: "3px",
              background: "var(--neem)",
              width: `${Math.min(100, Math.round(((job.paid ?? 0) / job.total) * 100))}%`,
            }}
          />
        </div>
        <div style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
          {money(job.paid)} {t("r3.job.of")} {money(job.total)}
        </div>
        {owed && !mine ? (
          <button
            type="button"
            data-mark
            disabled={received?.busy}
            onClick={() => received?.mark(job)}
            style={{
              marginTop: "12px",
              width: "100%",
              minHeight: "48px",
              borderRadius: "999px",
              border: 0,
              background: "var(--neem)",
              color: "var(--neem-ink)",
              fontSize: "16px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {t("r3.job.markBtn", { amount: money(left) })}
          </button>
        ) : null}
        {received?.failed ? (
          <p role="alert" style={{ color: "var(--danger-text)", margin: "8px 0 0" }}>
            {t("r3.customer.markFailed")}
          </p>
        ) : null}
      </div>
    ) : null;

  return (
    <section
      data-selected-job={job.id}
      aria-label={t("r3.customer.jobLine", {
        no: job.number,
        day: monthDay(lang, job.created_at || job.at),
      })}
      style={{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              fontSize: "13px",
              color: "var(--ink-muted)",
            }}
          >
            <span>{t("r3.customer.jobLine", { no: job.number, day })}</span>
            {/* A plain chip: My cost carries this card's one help bulb. */}
            <span
              style={{
                padding: "3px 9px",
                borderRadius: "999px",
                fontWeight: 700,
                background: state?.tone.bg ?? "var(--paper-3)",
                color: state?.tone.fg ?? "var(--ink)",
              }}
            >
              {state && owner ? t(state.key) : t(`status.${job.status}`)}
            </span>
          </div>
          <h2 style={{ margin: "4px 0 0", fontSize: wide ? "30px" : "26px", fontWeight: 600 }}>
            {job.customer}
          </h2>
          <p style={{ margin: "2px 0 0", color: "var(--ink-muted)" }}>{work}</p>
        </div>
        {owner && job.total > 0 ? (
          <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
            <IconButton
              icon="send"
              aria-label={t("r3.job.send")}
              onClick={() => onDialog?.("bill")}
            />
            {left > 0 ? (
              <IconButton
                icon="bell"
                aria-label={t("r3.job.remind")}
                onClick={() => onDialog?.("remind")}
              />
            ) : null}
            {wide ? (
              <IconButton
                icon="file-text"
                aria-label={t("r3.job.openBill")}
                aria-pressed={billOpen}
                onClick={onBill}
              />
            ) : (
              <IconButton
                icon="file-text"
                aria-label={t("r3.job.open")}
                onClick={() => navigate(`/jobs/${job.id}`)}
              />
            )}
          </div>
        ) : null}
      </div>
      <HeardLine timeline={detail.timeline} heardId={detail.heard_id} fields={fields} />
      {owner ? (
        <JobSteps
          loggedOn={weekdayDate(lang, job.created_at ?? job.at)}
          status={job.status}
          total={job.total}
          paid={job.paid}
        />
      ) : null}
      {mine ? (
        <UndoStrip offer={received.offer} onUndo={received.undo} busy={received.busy} />
      ) : null}
      {owner ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: wide ? "repeat(3, minmax(0, 1fr))" : "1fr",
            gap: wide ? "24px" : "16px",
          }}
        >
          {bill}
          <div>
            <div style={COL_HEAD}>{t("r3.myCost.title")}</div>
            <CostParts jobId={job.id} costItems={costItems} total={job.total ?? 0} />
          </div>
          {pay}
        </div>
      ) : null}
    </section>
  );
}
