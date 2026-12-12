// The money of the phone job page: where it stands (chip, received of total, progress), the one big Mark received with
// its 10 s undo ring, and My cost. Mounted for the owner and the manager only; a technician sees no money.
import { isOwed } from "@/data/derive.js";
import { JobCost } from "@/features/job/JobCost.tsx";
import { PayFigure } from "@/features/job/PayFigure.tsx";
import { ReceivedBlock } from "@/features/job/ReceivedBlock.tsx";
import { useT } from "@/i18n/index.jsx";

const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "14px 16px",
  borderRadius: "var(--r-m, 16px)",
  background: "var(--card, #fff)",
  border: "1px solid var(--rule, var(--line))",
};

/** MobilePay({ detail }): `detail` is the JobDetail. */
export default function MobilePay({ detail }) {
  const t = useT();
  const { job } = detail;
  const total = Number(job.total) || 0;
  return (
    <>
      {total > 0 ? (
        <section style={CARD} data-part="pay">
          <PayFigure job={job} size={32} />
          <ReceivedBlock
            jobId={job.id}
            due={Number(job.due_amount) || 0}
            total={total}
            canMark={isOwed(job)}
          />
        </section>
      ) : null}
      <section style={CARD} data-part="my-cost">
        <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
          <b>{t("r3.myCost.title")}</b>
          <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>{t("r3.job.onlyYou")}</span>
        </div>
        <JobCost detail={detail} />
      </section>
    </>
  );
}
