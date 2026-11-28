import { CardRow, StatusMark } from "@/components/kk";
import { useLang, usePick } from "@/i18n/index.jsx";
import { dueLabel, money } from "@/lib/format.js";
import { jobNames, moneyMark, useIsTeam } from "./shared.js";

/**
 * A job as a row to tap inside a sheet (D1, G2, W13): the same row the Jobs list draws.
 * Service centre: number, customer and vehicle, then who has it and when it is due, with its marks.
 * Solo: customer and work, with the amount and its mark.
 */
export function JobChoiceRow({ job, onClick, disabled }) {
  const team = useIsTeam();
  const pick = usePick();
  const { lang } = useLang();
  const names = jobNames(pick, job, team);

  if (!team) {
    const mark = moneyMark({ payment: job.payment });
    return (
      <CardRow as="button" onClick={onClick} disabled={disabled} className="items-start gap-[12px]">
        <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className="text-strong font-semibold">{names}</span>
          {job.work ? <span className="text-small text-ink-2">{pick.line(job.work)}</span> : null}
        </span>
        <span className="flex flex-none flex-col items-end gap-[6px]">
          {job.total ? (
            <span className="tabular text-strong font-semibold">{money(job.total)}</span>
          ) : null}
          {mark ? <StatusMark kind={mark} /> : null}
        </span>
      </CardRow>
    );
  }

  const assignee = pick.field(job, "assignee");
  const due = job.due && !job.overdue ? dueLabel(lang, job.due) : "";
  const meta = [assignee, due].filter(Boolean).join(" · ");
  return (
    <CardRow as="button" onClick={onClick} disabled={disabled} className="flex-col gap-[6px]">
      <span className="text-strong font-semibold">
        {job.number ? <span className="tabular font-normal text-ink-2">{job.number} </span> : null}
        {names}
      </span>
      <span className="flex flex-wrap items-center gap-[8px]">
        <span className="whitespace-nowrap text-small text-ink-2">{meta}</span>
        <span className="ml-auto flex items-center gap-[8px]">
          {job.overdue ? <StatusMark kind="late" /> : null}
          <StatusMark kind={job.status} />
        </span>
      </span>
    </CardRow>
  );
}
