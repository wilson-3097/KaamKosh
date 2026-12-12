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
  if (profit === 0)
    return (
      <p
        role="status"
        data-part="profit-line"
        style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--muted)" }}
      >
        {t("rd.b.breakEven")}
      </p>
    );
  const loss = profit < 0;
  const gain = Math.abs(profit);
  return (
    <div role={loss ? "status" : undefined} data-part={loss ? "profit-line" : undefined}>
      <SplitBar
        parts={cost}
        profit={gain}
        soft
        spread
        loss={loss}
        amounts={{ parts: money(cost), profit: money(gain) }}
        labels={{
          parts: t("rd.job.parts", { amount: money(cost) }),
          profit: t(loss ? "rd.b.loss" : "rd.job.profit", { amount: money(gain) }),
        }}
      />
    </div>
  );
}
