// The one profit-or-loss line of a job, shown only when the job is opened (never on lists).
// Profit: the parts/profit bar (its legend says "Profit X"); loss: a danger line; equal: a neutral line.
// No bill or no known cost: nothing (the caller shows its "not enough" hint).
import { SplitBar } from "@/components/ts/m/redesign/index.ts";
import type { T } from "@/features/job/details/types.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

/** True when there is a profit or loss to say: a bill and a known cost. */
export const hasProfit = (bill: number, cost: number) => bill > 0 && cost > 0;

export function ProfitView({ bill, cost }: { bill: number; cost: number }) {
  const t = useT() as T;
  if (!hasProfit(bill, cost)) return null;
  const profit = bill - cost;
  if (profit > 0)
    return (
      <SplitBar
        parts={cost}
        profit={profit}
        labels={{
          parts: t("rd.job.parts", { amount: money(cost) }),
          profit: t("rd.job.profit", { amount: money(profit) }),
        }}
      />
    );
  return (
    <p
      role="status"
      data-part="profit-line"
      style={{
        margin: 0,
        fontSize: 14,
        fontWeight: 600,
        color: profit < 0 ? "var(--danger-text)" : "var(--muted)",
      }}
    >
      {profit < 0 ? t("rd.b.loss", { amount: money(-profit) }) : t("rd.b.breakEven")}
    </p>
  );
}
