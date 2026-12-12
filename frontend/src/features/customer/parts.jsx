// The pieces both customer pages share: the hero, the two totals, Best / Worst, and a job slip.
import { Avatar } from "@/components/ts/Avatar.jsx";
import { StateChip } from "@/components/ts/r3/index.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, monthDay, monthYear } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";
import { bestWorst, owedOf, payState } from "./view.js";

const CARD = {
  background: "var(--card)",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-m)",
  boxShadow: "var(--sh-1)",
};

/** The avatar, the name, "N jobs" and "First job ...". Props: name, phone, count, since (a date or null). */
export function Hero({ name, phone, count, since, big }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
      <Avatar name={name} phone={phone} size={48} style={{ width: "56px", height: "56px" }} />
      <div style={{ minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: big ? "34px" : "30px", fontWeight: 600 }}>{name}</h1>
        <div style={{ fontSize: "13px", color: "var(--ink-muted)", marginTop: "4px" }}>
          <b>{t(count === 1 ? "r3.customer.oneJob" : "r3.customer.nJobs", { n: count })}</b>
          {since ? ` · ${t("r3.customer.firstJob", { day: monthYear(lang, since) })}` : ""}
        </div>
      </div>
    </div>
  );
}

/** Total billed and Left to pay, with the state word of what is owed. */
export function Totals({ jobs, billed, owner }) {
  const t = useT();
  if (!owner) return null;
  const owed = owedOf(jobs);
  const late = jobs.some((job) => job.overdue && job.due_amount > 0 && job.payment !== "received");
  const part = jobs.some((job) => job.payment === "partial");
  const word = !owed
    ? ["r3.customer.nothingOwed", "var(--ok)"]
    : late
      ? ["status.late", "var(--danger-text)"]
      : [part ? "pay.partial" : "pay.pending", "var(--warning-text)"];
  return (
    <div style={{ ...CARD, display: "grid", gridTemplateColumns: "1fr 1fr" }}>
      <div style={{ padding: "12px 16px", minWidth: 0 }}>
        <div style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
          {t("r3.customer.totalBilled")}
        </div>
        <div
          style={{
            fontSize: "26px",
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            overflowWrap: "anywhere",
          }}
        >
          {money(billed)}
        </div>
      </div>
      <div style={{ padding: "12px 16px", borderLeft: "1px solid var(--rule)", minWidth: 0 }}>
        <div style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
          {t("r3.customer.leftToPay")}
        </div>
        <div
          style={{
            fontSize: "26px",
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            overflowWrap: "anywhere",
          }}
        >
          {money(owed)}
        </div>
        <span style={{ fontSize: "12px", fontWeight: 700, color: word[1] }}>{t(word[0])}</span>
      </div>
    </div>
  );
}

/** "Profit ₹900" green, "Loss ₹500" red. */
export function ProfitText({ profit, small }) {
  const t = useT();
  const loss = isLoss(profit);
  return (
    <span style={{ color: loss ? LOSS_COLOR : "var(--ok)", fontSize: small ? "12px" : undefined }}>
      {t(loss ? "r3.myCost.loss" : "r3.myCost.profit", { amount: profitMoney(profit) })}
    </span>
  );
}

/** Best job, and Worst job when it lost money. Nothing without two jobs that have a cost. */
export function BestWorst({ jobs, owner }) {
  const t = useT();
  const { best, worst } = bestWorst(jobs);
  if (!owner || !best) return null;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        fontSize: "14px",
        padding: "0 4px",
      }}
    >
      <span data-best>
        {t("r3.customer.best", { no: best.number })}, <ProfitText profit={best.profit} />
      </span>
      {worst ? (
        <span data-worst>
          {t("r3.customer.worst", { no: worst.number })}, <ProfitText profit={worst.profit} />
        </span>
      ) : null}
    </div>
  );
}

/** One job as a slip: the work, "Job 12, Dec 3", what is left (or the bill), the state chip (one help bulb) and profit. */
export function JobSlip({ job, on, owner, onPick }) {
  const t = useT();
  const { lang } = useLang();
  const state = owner ? payState(job) : null;
  const pick = (event) => {
    if (!event.target.closest("button")) onPick(job);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: the state chip inside is a button, so the slip cannot be one
    <div
      role="button"
      tabIndex={0}
      aria-pressed={on}
      data-job={job.id}
      onClick={pick}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onPick(job);
        }
      }}
      style={{
        ...CARD,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        gap: "4px 12px",
        padding: "12px 14px 12px 20px",
        position: "relative",
        cursor: "pointer",
        boxShadow: on ? "0 0 0 2px var(--neem), var(--sh-2)" : "var(--sh-1)",
      }}
    >
      <i
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 10,
          bottom: 10,
          width: 4,
          borderRadius: "0 3px 3px 0",
          background: state?.tone.fg ?? "var(--rule)",
        }}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: "15.5px", fontWeight: 600 }}>{pickLine(lang, job.work)}</div>
        <div style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
          {t("r3.customer.jobLine", {
            no: job.number,
            day: monthDay(lang, job.created_at || job.at),
          })}
        </div>
      </div>
      {state ? (
        <div
          style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}
        >
          <b style={{ fontSize: "17px", fontVariantNumeric: "tabular-nums" }}>
            {money(job.due_amount > 0 ? job.due_amount : job.total)}
          </b>
          <StateChip label={t(state.key)} tone={state.tone} />
          {job.cost > 0 && typeof job.profit === "number" ? (
            <ProfitText profit={job.profit} small />
          ) : null}
        </div>
      ) : (
        <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
          {t(`status.${job.status}`)}
        </span>
      )}
    </div>
  );
}
