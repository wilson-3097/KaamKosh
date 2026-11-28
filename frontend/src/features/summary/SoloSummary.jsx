import { useMutation } from "@tanstack/react-query";
import { Check, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { Button, Card, CardRow, PaidCheck, Tile } from "@/components/kk";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { dueLabel, money, monthLabel } from "@/lib/format.js";
import { cn } from "@/lib/utils.js";
import { Column, Columns, FailedLine, QuietLine, SectionLabel, Tiles } from "./parts.jsx";

/** The tallest bar: 80px on the phone (H4), 96px on the web (W15). */
const BAR_MAX = { phone: 80, web: 96 };

/** "2–8": the days of the month a week runs from and to. */
function weekRange(week) {
  return `${Number(week.from.slice(8, 10))}–${Number(week.to.slice(8, 10))}`;
}

/** Customers who still owe, each with the small Paid button. */
function MoneyPending({ jobs }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const voice = useVoice();
  const paid = useMutation({
    mutationFn: (id) => api.markPaid(id),
    // present() shows the answer and reads the lists again.
    onSuccess: (response) => voice.present(response),
  });

  if (jobs.length === 0) return <QuietLine>{t("summary.nothingPending")}</QuietLine>;

  return (
    <>
      <Card>
        {jobs.map((job) => (
          <CardRow
            key={job.id}
            saved={job.id === voice.highlightJobId}
            className="items-center gap-3 py-3"
          >
            <Link
              to={`/jobs/${job.id}`}
              className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-ink no-underline"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-strong font-semibold">
                  {pick.field(job, "customer") ||
                    pick.line(job.work) ||
                    t("job.number", { n: job.number })}
                </span>
                <span className="text-small text-ink-2">
                  {dueLabel(lang, job.completed_at ?? job.at)}
                </span>
              </span>
              <span className="tabular flex-none text-strong font-semibold">
                {money(job.total)}
              </span>
            </Link>
            <Button
              variant="outline"
              size="small"
              icon={PaidCheck}
              className="flex-none"
              disabled={paid.isPending}
              onClick={() => paid.mutate(job.id)}
            >
              {t("summary.paid")}
            </Button>
          </CardRow>
        ))}
      </Card>
      {paid.isError ? <FailedLine className="mt-3" /> : null}
    </>
  );
}

/** Four bars, one per week: the amount over each, the days under it, this week in ink. */
function WeeklyBars({ weeks, wide, className }) {
  const t = useT();
  const most = Math.max(0, ...weeks.map((week) => week.earned));
  const tallest = wide ? BAR_MAX.web : BAR_MAX.phone;
  return (
    <Card className={className}>
      <div className="flex flex-col gap-4 p-4">
        <h2 className="text-small font-semibold text-ink-2">{t("summary.earnedEachWeek")}</h2>
        <div className="flex items-end gap-3">
          {weeks.map((week, index) => {
            const height = most > 0 ? Math.round((week.earned / most) * tallest) : 0;
            return (
              <div key={week.from} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span className="tabular text-small font-semibold">{money(week.earned)}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "block w-full",
                    height > 0 ? "rounded-[6px]" : "rounded-[1px]",
                    index === weeks.length - 1 ? "bg-ink" : "bg-line-strong",
                  )}
                  style={{ height: `${Math.max(2, height)}px` }}
                />
                <span className="tabular text-small text-ink-2">{weekRange(week)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

/** The solo worker's Summary (H4, W15): the month, three tiles, money pending, weekly earnings. */
export default function SoloSummary({ summary, wide }) {
  const t = useT();
  const { lang } = useLang();
  const pending = (
    <>
      <SectionLabel wide={wide}>{t("summary.moneyPending")}</SectionLabel>
      <MoneyPending jobs={summary.pending_jobs} />
    </>
  );
  return (
    <>
      <SectionLabel wide={wide}>{monthLabel(lang, `${summary.month}-01`)}</SectionLabel>
      <Tiles wide={wide} columns={3}>
        <Tile
          count={money(summary.received)}
          label={t("summary.paid")}
          icon={PaidCheck}
          tone="ok"
          wide={!wide}
        />
        <Tile
          count={money(summary.pending)}
          label={t("summary.pending")}
          icon={Clock}
          tone="wait"
        />
        <Tile count={summary.jobs} label={t("summary.jobs")} icon={Check} />
      </Tiles>
      {wide ? (
        <Columns wide>
          <Column>
            <WeeklyBars weeks={summary.weeks} wide />
          </Column>
          <Column>{pending}</Column>
        </Columns>
      ) : (
        <Columns>
          <Column>{pending}</Column>
          <WeeklyBars weeks={summary.weeks} className="mt-3" />
        </Columns>
      )}
    </>
  );
}
