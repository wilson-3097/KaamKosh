// Under a job's amount in a table: "Profit ₹900" or, in red, "Loss ₹500". Nothing without a cost.
import { useT } from "@/i18n/index.jsx";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";

const LINE = { display: "block", fontSize: "12px", color: "var(--success-text)" };

/** Props: `job` (a JobSummary), or `profit` (a sum over a customer's jobs; null says nothing). */
export default function ProfitLine({ job, profit }) {
  const t = useT();
  const value = profit === undefined ? job.profit : profit;
  if (profit === undefined && !(job.cost > 0)) return null;
  if (value === null || value === undefined) return null;
  return (
    <span style={isLoss(value) ? { ...LINE, color: LOSS_COLOR } : LINE}>
      {t(profitKey(value, "job.profit", "job.loss"))} {profitMoney(value)}
    </span>
  );
}
