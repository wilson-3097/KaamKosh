// Under a job's amount in a table: "Profit ₹900" or, in red, "Loss ₹500". Nothing without a cost.
import { useT } from "@/i18n/index.jsx";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";

const LINE = { display: "block", fontSize: "12px", color: "var(--muted)" };

/** Props: `job` (a JobSummary). */
export default function ProfitLine({ job }) {
  const t = useT();
  if (!(job.cost > 0) || job.profit === null || job.profit === undefined) return null;
  return (
    <span style={isLoss(job.profit) ? { ...LINE, color: LOSS_COLOR } : LINE}>
      {t(profitKey(job.profit, "job.profit", "job.loss"))} {profitMoney(job.profit)}
    </span>
  );
}
