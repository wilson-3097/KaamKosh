import { Card, DayLabel } from "@/components/kk";
import { useLang, useT } from "@/i18n/index.jsx";
import { dayLabel, istDay } from "@/lib/format.js";
import { ShopRow, SoloRow } from "./rows.jsx";

/** Jobs in list order, cut into runs of the same India day. */
export function byDay(jobs) {
  const groups = [];
  for (const job of jobs) {
    const day = istDay(job.at);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.jobs.push(job);
    else groups.push({ day, at: job.at, jobs: [job] });
  }
  return groups;
}

/** One heading and the card under it. On the web the first heading sits at the top of the column. */
function Group({ label, first, wide, empty = false, children }) {
  return (
    <section className="flex flex-none flex-col">
      <DayLabel as="h2" className={wide && first ? "mt-0" : undefined}>
        {label}
      </DayLabel>
      {empty ? null : <Card>{children}</Card>}
    </section>
  );
}

/**
 * The list of jobs. A solo worker's jobs are grouped by day, newest first (canvas B1). A shop's
 * open jobs sit in one card under "Open jobs · 7" (C1, H0), the finished ones in a card after it.
 * `selectedId` tints the open job (web), `savedId` the job just written.
 */
export default function JobList({ jobs, solo, wide = false, selectedId = null, savedId = null }) {
  const t = useT();
  const { lang } = useLang();
  const Row = solo ? SoloRow : ShopRow;
  const rows = (list) =>
    list.map((job) => (
      <Row key={job.id} job={job} selected={job.id === selectedId} saved={job.id === savedId} />
    ));

  if (solo) {
    return byDay(jobs).map((group, index) => (
      <Group key={group.day} label={dayLabel(lang, group.at)} first={index === 0} wide={wide}>
        {rows(group.jobs)}
      </Group>
    ));
  }

  const open = jobs.filter((job) => job.status !== "completed");
  const finished = jobs.filter((job) => job.status === "completed");
  return (
    <>
      <Group label={t("jobs.open", { n: open.length })} first wide={wide} empty={open.length === 0}>
        {rows(open)}
      </Group>
      {finished.length > 0 ? (
        <Group label={t("jobs.finished")} wide={wide}>
          {rows(finished)}
        </Group>
      ) : null}
    </>
  );
}
