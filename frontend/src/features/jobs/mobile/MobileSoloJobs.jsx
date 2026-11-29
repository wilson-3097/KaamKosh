// /jobs for a solo worker on a phone: imran-jobs (the list by day) and empty-jobs (nothing saved).
import { MPendingBanner } from "@/components/ts/m/MPending.jsx";
import { PageTitle22 } from "@/components/ts/m/MTitles.jsx";
import { pendingOf, soloDays } from "@/data/derive.js";
import { useJobs } from "@/data/queries.js";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { dayHeader } from "@/lib/format.js";
import { DayCard, EmptyStatePanel, JobRow, LoadFailed, LoadingBlocks } from "./soloParts.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Jobs of a solo worker: pending money, then one card per day, newest first. */
export default function MobileSoloJobs() {
  const t = useT();
  const { lang } = useLang();
  const { highlightJobId } = useVoice();
  const query = useJobs();
  const jobs = query.data?.jobs;
  const pending = pendingOf(jobs ?? []);
  const now = new Date();

  let content;
  if (!jobs && query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else if (!jobs) {
    content = <LoadingBlocks />;
  } else if (jobs.length === 0) {
    content = <EmptyStatePanel />;
  } else {
    content = (
      <>
        {pending.count > 0 ? (
          <MPendingBanner
            to="/pending"
            label={t("m.solo.pendingMoney")}
            amount={pending.total}
            jobs={pending.count}
          />
        ) : null}
        {soloDays(jobs).map((day) => (
          <DayCard key={day.day} label={dayHeader(lang, day.day, now)}>
            {day.jobs.map((job, index) => (
              <JobRow
                key={job.id}
                job={job}
                first={index === 0}
                saved={job.id === highlightJobId}
              />
            ))}
          </DayCard>
        ))}
      </>
    );
  }

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" hint={t("voice.hint.jobs")} />}>
      <PageTitle22>{t("nav.jobs")}</PageTitle22>
      {content}
    </MobileShell>
  );
}
