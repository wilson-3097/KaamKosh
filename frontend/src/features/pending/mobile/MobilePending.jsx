// /pending on a phone (a solo worker, and a manager): imran-pending.
import { useMutation } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { api } from "@/api";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MetricLg } from "@/components/ts/m/MMetric.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { owedOf, pendingOf } from "@/data/derive.js";
import { useJobs } from "@/data/queries.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import {
  LoadFailed,
  LoadingBlocks,
  PendingJobCard,
  QuietLine,
} from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { useIsTeam } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { jobsCount, money, weekdayDate } from "@/lib/format.js";
import { useTween } from "@/lib/motion.ts";

const BODY = { padding: "16px", gap: "12px" };
// en-imran-pending: the big total and "from 2 jobs".
const TOTAL_ROW = { display: "flex", alignItems: "baseline", gap: "10px" };
const TOTAL_NOTE = { fontSize: "17px", color: "var(--ink-muted)" };

/** Money still to come, one card per job with Mark received. */
export default function MobilePending() {
  const t = useT();
  const { lang } = useLang();
  const { present } = useVoice();
  const query = useJobs();
  const jobs = query.data?.jobs;
  const pending = pendingOf(jobs ?? []);
  const totalShown = useTween(pending.total ?? 0);
  const team = useIsTeam();
  const [remindId, setRemindId] = useState(null);

  const paid = useMutation({
    mutationFn: (id) => api.markPaid(id),
    // present() shows the reply with Undo and reads the lists again.
    onSuccess: (response) => present(response),
  });

  // The example sentence is built from the first pending job, as the artboard does.
  const first = pending.jobs?.[0];
  const hint = t(
    "voice.hint.pending",
    first?.customer
      ? { name: first.customer, amount: owedOf(first) }
      : { name: "Khanna ji", amount: 650 },
  );

  let content;
  if (!jobs && query.isError) {
    content = <LoadFailed error={query.error} onRetry={() => query.refetch()} />;
  } else if (!jobs) {
    content = <LoadingBlocks count={2} />;
  } else if (pending.count === 0) {
    content = <QuietLine>{t("m.solo.nothingPending")}</QuietLine>;
  } else {
    content = (
      <>
        <div style={TOTAL_ROW}>
          <MetricLg tabular>{money(totalShown)}</MetricLg>
          <span style={TOTAL_NOTE}>
            {t("m.solo.fromJobs", { count: jobsCount(lang, pending.count) })}
          </span>
        </div>
        {pending.jobs.map((job) => (
          <Fragment key={job.id}>
            <PendingJobCard
              job={job}
              title={[job.customer || t("reply.noCustomer"), team ? job.vehicle : null]
                .filter(Boolean)
                .join(" · ")}
              dateText={weekdayDate(lang, job.completed_at ?? (job.created_at || job.at))}
              busy={paid.isPending && paid.variables === job.id}
              disabled={paid.isPending}
              onPaid={(id) => paid.mutate(id)}
              onRemind={setRemindId}
            />
            {paid.isError && paid.variables === job.id ? (
              <MErrorLine icon={paid.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
                {paid.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
              </MErrorLine>
            ) : null}
          </Fragment>
        ))}
      </>
    );
  }

  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" hint={hint} />}>
      <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
      <PageTitle24>{t("m.solo.pendingMoney")}</PageTitle24>
      {content}
      <BillSheet
        open={remindId !== null}
        onClose={() => setRemindId(null)}
        jobId={remindId}
        kind="remind"
      />
    </MobileShell>
  );
}
