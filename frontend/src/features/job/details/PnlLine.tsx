import { useT } from "@/i18n/index.jsx";
import { isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";

/** The one profit line of an opened job: "Profit ₹X", "Loss ₹X" or "Break-even"; nothing when no profit is known (null). */
export function PnlLine({ profit }: { profit: number | null }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  if (profit === null) return null;
  const even = profit === 0;
  const text = even
    ? t("rd.pnl.even")
    : t(isLoss(profit) ? "rd.pnl.loss" : "rd.pnl.profit", { amount: profitMoney(profit) });
  return (
    <p
      data-part="pnl"
      data-tone={even ? "neutral" : isLoss(profit) ? "danger" : "success"}
      style={{
        margin: 0,
        fontSize: 14,
        fontWeight: 700,
        color: even ? "var(--muted)" : isLoss(profit) ? LOSS_COLOR : "var(--success-text)",
      }}
    >
      {text}
    </p>
  );
}
