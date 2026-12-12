import { CostParts } from "@/features/job/parts/index.ts";
import { useT } from "@/i18n/index.jsx";

/** The job's JobDetail, read by field. */
// biome-ignore lint/suspicious/noExplicitAny: a plain API object
type Detail = any;

/** CostParts with the part of job.cost the rows do not cover shown as "Parts bought" (a cost said as one total). */
export function JobCost({ detail }: { detail: Detail }) {
  const t = useT() as (key: string) => string;
  const { job } = detail;
  const rows: { id: number; description: string; amount: number }[] = detail.cost_items ?? [];
  const rest = (job.cost ?? 0) - rows.reduce((n, r) => n + r.amount, 0);
  const costItems =
    rest > 0 ? [{ id: -1, description: t("r3.myCost.bought"), amount: rest }, ...rows] : rows;
  return <CostParts jobId={job.id} costItems={costItems} total={Number(job.total) || 0} />;
}
