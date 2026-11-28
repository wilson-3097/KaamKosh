import { memo } from "react";
import { Link } from "react-router-dom";
import { CardRow, StatusMark } from "@/components/kk";
import { customerVehicle, whoWhen } from "@/features/job/meta.js";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const PAYMENT_MARK = { received: "paid", pending: "pending" };

/** What every row shares: it opens its job, and shows whether it is the open or the just-saved one. */
function rowProps(job, selected, saved) {
  return {
    as: Link,
    to: `/jobs/${job.id}`,
    selected: selected && !saved,
    saved,
    "aria-current": selected ? "true" : undefined,
    "data-job": job.id,
  };
}

// Both rows are memoised: the list is read again every 5 s and an unchanged job comes back as
// the same object, so a long list (80 jobs and more) redraws only the rows that changed.

/** A solo worker's job (canvas B1): the customer and the work, the amount and Paid or Pending. */
export const SoloRow = memo(function SoloRow({ job, selected = false, saved = false }) {
  const t = useT();
  const pick = usePick();
  const name = pick.field(job, "customer");
  const work = pick.line(job.work);
  const mark = PAYMENT_MARK[job.payment];
  return (
    <CardRow {...rowProps(job, selected, saved)} className="items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="text-strong">{name || work || t("job.number", { n: job.number })}</div>
        {name && work ? <div className="text-small text-ink-2">{work}</div> : null}
      </div>
      <div className="flex flex-none flex-col items-end gap-1.5">
        {job.total > 0 || mark ? (
          <div className="tabular text-strong">{money(job.total)}</div>
        ) : null}
        {mark ? <StatusMark kind={mark} /> : null}
      </div>
    </CardRow>
  );
});

/** A shop's job card (canvas C1, H0): number, customer and vehicle, who and when, the marks. */
export const ShopRow = memo(function ShopRow({ job, selected = false, saved = false }) {
  const pick = usePick();
  const { lang } = useLang();
  const meta = whoWhen(pick, lang, job);
  return (
    <CardRow {...rowProps(job, selected, saved)} className="flex-col gap-1.5">
      <div className="text-strong">
        <span className="tabular font-normal text-ink-2">{job.number} </span>
        {customerVehicle(pick, job)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {meta ? <div className="whitespace-nowrap text-small text-ink-2">{meta}</div> : null}
        <div className="ml-auto flex items-center gap-2">
          {job.overdue ? <StatusMark kind="late" /> : null}
          <StatusMark kind={job.status} />
        </div>
      </div>
    </CardRow>
  );
});
