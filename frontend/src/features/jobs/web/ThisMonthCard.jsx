// The "This month" card of the Jobs page (en-web-imran-jobs): what was earned and how many jobs.
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WMiniStat } from "@/components/ts/w/WStats.jsx";
import { useHisaab } from "@/data/queries.js";
import { FailedLine, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const STATS = { display: "flex", gap: "20px" };

/** This month's money of a solo worker, the same figures as Hisaab's "Earned this month". Props: none. */
export default function ThisMonthCard() {
  const t = useT();
  const summary = useHisaab(undefined);
  let body;
  if (summary.data) {
    body = (
      <div style={STATS}>
        <WMiniStat
          label={t("w.solo.month.earned")}
          value={money(summary.data.earned?.value ?? 0)}
        />
        <WMiniStat label={t("w.solo.month.jobs")} value={summary.data.earned?.jobs ?? 0} />
      </div>
    );
  } else if (summary.isError) {
    body = <FailedLine error={summary.error} onRetry={() => summary.refetch()} />;
  } else {
    body = <LoadingBlock height={56} />;
  }
  return (
    <WCard pad="20px" gap="10px" style={{ borderRadius: "20px" }}>
      <WCardHead title={t("w.solo.month.title")} />
      {body}
    </WCard>
  );
}
