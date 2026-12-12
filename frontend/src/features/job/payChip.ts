type T = (key: string, vars?: Record<string, unknown>) => string;
interface PayJob {
  total?: number;
  paid?: number;
  payment?: string | null;
  overdue?: boolean;
}

const OK = { bg: "var(--ok-soft)", fg: "var(--ok)" };
const WARN = { bg: "var(--warn-soft)", fg: "var(--warn)" };
const LATE = { bg: "var(--verm-soft)", fg: "var(--verm)" };

/** The money state of a job as the slips show it: the chip (word, tone) and the receipt spine colour. */
export function payChip(job: PayJob, t: T) {
  const total = Number(job.total) || 0;
  const left = total - (Number(job.paid) || 0);
  if (!total)
    return {
      label: "",
      tone: undefined,
      spine: "var(--paper-3)",
    };
  if (left <= 0) return { label: t("pay.received"), tone: OK, spine: "var(--ok)" };
  if (job.overdue)
    return {
      label: t("status.late"),
      tone: LATE,
      spine: "var(--verm)",
    };
  const partial = (job.paid ?? 0) > 0;
  return {
    label: t(partial ? "pay.partial" : "pay.pending"),
    tone: WARN,
    spine: "var(--warn)",
  };
}
