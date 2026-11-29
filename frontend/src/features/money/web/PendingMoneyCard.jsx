// The "Pending money" card of a solo worker (en-web-imran-jobs, en-web-imran-hisaab): the sum that
// still waits, and one row per job with a Received button. Shared by the Jobs page and U11's
// Hisaab side column. Props: none.
import { useMutation } from "@tanstack/react-query";
import { api } from "@/api/index.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { owedOf, pendingOf } from "@/data/derive.js";
import { useSummary } from "@/data/queries.js";
import { FailedLine, failedWords, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { jobsCount, money, monthDay } from "@/lib/format.js";

const BIG = { fontSize: "28px", lineHeight: "34px", fontWeight: "600" };
const BIG_SUFFIX = { fontSize: "14px", fontWeight: "400", color: "var(--ink-muted)" };
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
};
const ROW_TEXT = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const ROW_TITLE = { fontSize: "14px", fontWeight: "500" };
const ROW_SUB = {
  fontSize: "13px",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
// Not drawn: the line under the figure when nothing is pending, and the failure of a Received tap.
const NONE = { fontSize: "14px", color: "var(--ink-muted)" };
const ALERT = { fontSize: "14px", fontWeight: "500", color: "var(--danger-text)" };

/** The pending money of a solo worker, with Received taps (each answers through the voice panel). */
export default function PendingMoneyCard() {
  const t = useT();
  const { lang } = useLang();
  const voice = useVoice();
  const summary = useSummary();
  const paid = useMutation({
    mutationFn: (id) => api.markPaid(id),
    onSuccess: (response) => voice.present(response),
  });

  let body;
  if (summary.data) {
    const rows = pendingOf(summary.data.pending_jobs).jobs;
    body = (
      <>
        <span style={BIG}>
          {`${money(summary.data.pending ?? 0)} `}
          <span style={BIG_SUFFIX}>
            {t("w.solo.pending.count", { jobs: jobsCount(lang, rows.length) })}
          </span>
        </span>
        {rows.length === 0 ? <span style={NONE}>{t("w.solo.pending.none")}</span> : null}
        <div>
          {rows.map((job) => {
            const work = pickLine(lang, job.work);
            return (
              <div key={job.id} style={ROW} data-pending={job.id}>
                <div style={ROW_TEXT}>
                  <span style={ROW_TITLE}>
                    {`${job.customer || t("reply.noCustomer")} · ${money(owedOf(job))}`}
                  </span>
                  <span style={ROW_SUB}>
                    {[monthDay(lang, job.at), work].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <WButton
                  variant="secondary"
                  size={32}
                  icon="check"
                  busy={paid.isPending && paid.variables === job.id}
                  disabled={paid.isPending}
                  onClick={() => paid.mutate(job.id)}
                >
                  {t("w.solo.pending.received")}
                </WButton>
              </div>
            );
          })}
        </div>
        {paid.isError ? (
          <span role="alert" style={ALERT}>
            {failedWords(paid.error, t)}
          </span>
        ) : null}
      </>
    );
  } else if (summary.isError) {
    body = <FailedLine onRetry={() => summary.refetch()} />;
  } else {
    body = <LoadingBlock height={96} />;
  }

  return (
    <WCard pad="20px" gap="10px">
      <WCardHead title={t("w.solo.pending.title")} />
      {body}
    </WCard>
  );
}
