import type { JobSummary } from "@kaamkosh/shared/types";

/**
 * The one meaning of "money owed on this job", read by the summary, the spoken "paisa baaki", the daily brief, the
 * jobs filter, Hisaab and the owed lists: the job was said to be pending or part paid, or it is finished and
 * something is still due (a bill nobody has paid yet).
 */
export const isOwed = (j: Pick<JobSummary, "due_amount" | "payment" | "completed_at">): boolean =>
  j.payment === "pending" ||
  j.payment === "partial" ||
  (j.completed_at != null && j.due_amount > 0);
