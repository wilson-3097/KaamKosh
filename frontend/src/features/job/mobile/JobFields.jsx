// The five fields of a job a manager or a solo worker can fix by typing: Finding, Work done, Amount, Payment and
// Parts cost, as rows with their pencils (InlineEdit). A technician gets none of these rows.
import { findingFromWork } from "@/lib/finding.js";
import { money } from "@/lib/format.js";
import InlineEdit from "./InlineEdit.jsx";

const NONE = "—";
const PAY_KEY = { received: "pay.received", pending: "pay.pending", partial: "pay.partial" };

/** The newest line of one kind among the live updates (the timeline comes newest first). */
export function latestLine(timeline, kind) {
  for (const item of timeline) {
    if (item.deleted_at) continue;
    const line = item[`${kind}_t`] ?? (item[kind] ? { hi: item[kind], en: item[kind] } : null);
    if (line) return line;
  }
  return null;
}

/**
 * jobEditRows({ t, line, job, timeline }): `[{ key, label, text, node }]` (`text` is the value as shown). `line` turns a { hi, en } line into the shown
 * language's text. The value of each row is its own InlineEdit.
 */
export function jobEditRows({ t, line, job, timeline = [] }) {
  const finding = latestLine(timeline, "diagnosis");
  const work = latestLine(timeline, "work_done") ?? job.work;
  const workText = work ? line(work) : "";
  // no finding said: one written from the work, so the row is never empty (owner, 30 Nov)
  const findingText = finding ? line(finding) : findingFromWork(workText);
  const row = (key, field, label, kind, initial, shown) => ({
    key,
    label,
    text: shown,
    node: (
      <InlineEdit job={job} field={field} label={label} kind={kind} initial={initial}>
        {shown}
      </InlineEdit>
    ),
  });
  return [
    row("finding", "finding", t("reply.fact.finding"), "text", findingText, findingText || NONE),
    row("work", "work_done", t("reply.fact.work"), "text", workText, workText || NONE),
    row(
      "amount",
      "amount",
      t("reply.fact.amount"),
      "money",
      job.total > 0 ? String(job.total) : "",
      job.total > 0 ? money(job.total) : NONE,
    ),
    row(
      "payment",
      "payment",
      t("reply.fact.payment"),
      "payment",
      "",
      // a bill that is owed with nothing said about payment reads "Pending", as its icon does
      PAY_KEY[job.payment] ? t(PAY_KEY[job.payment]) : job.owed ? t(PAY_KEY.pending) : NONE,
    ),
    row(
      "parts",
      "parts_cost",
      t("w.job.partsCost"),
      "money",
      job.cost > 0 ? String(job.cost) : "",
      job.cost > 0 ? money(job.cost) : NONE,
    ),
  ];
}
