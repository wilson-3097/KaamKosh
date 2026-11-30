// The money summary on the phone: a solo worker's (imran-hisaab) and a manager's (meena-hisaab).
// The two artboards are one skeleton; what differs is who the last card counts (people.kind),
// the back link, and the month label width. U5.

import { useSearchParams } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MLegend, MMonthBarRow, MRankBarRow } from "@/components/ts/m/MBars.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MetricLg, MetricMd } from "@/components/ts/m/MMetric.jsx";
import { MPendingRow } from "@/components/ts/m/MPending.jsx";
import { CardHead, CardTitle17, PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { barPct } from "@/data/derive.js";
import { useHisaab } from "@/data/queries.js";
import { LoadFailed, Loading } from "@/features/home/mobile/homeParts.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { chartMonth, istDay, jobsCount, money, rangeLabel } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";
import { useSession } from "@/session/index.jsx";
import RangeFilter from "../RangeFilter.jsx";
import { spanOf } from "../range.js";
import GlanceCard from "../web/GlanceCard.jsx";

const BODY = { padding: "16px 16px 24px", gap: "14px" };
const TITLE_BLOCK = { display: "flex", flexDirection: "column", gap: "2px" };
const RANGE = { fontSize: "15px", color: "var(--ink-muted)" };
const HEAD_STACK = { display: "flex", flexDirection: "column", gap: "2px" };
const SUB = { fontSize: "15px", color: "var(--ink-muted)" };
const _COMPARE = {
  borderTop: "1px dashed var(--line)",
  paddingTop: "10px",
  display: "flex",
  justifyContent: "space-between",
  fontSize: "16px",
};
const _COMPARE_LABEL = { color: "var(--ink-muted)" };
const _COMPARE_VALUE = { fontWeight: "600" };
// Cost and profit under the total, in the same card.
const PAIR = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "16px",
  borderTop: "1px solid var(--line)",
  paddingTop: "12px",
};
const PAIR_CELL = { display: "flex", flexDirection: "column", gap: "4px" };
const PAIR_CELL_NEXT = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  borderLeft: "1px dashed var(--line)",
  paddingLeft: "16px",
};
const PERSON = { display: "flex", flexDirection: "column", gap: "4px" };
const PERSON_MONEY = { fontSize: "14px", color: "var(--ink-muted)" };
const PAIR_LABEL = { fontSize: "15px", color: "var(--ink-muted)" };

/** The month before a "YYYY-MM", as "YYYY-MM-01". */
function _monthBefore(month) {
  const [year, number] = month.split("-").map(Number);
  return `${istDay(new Date(Date.UTC(year, number - 2, 1))).slice(0, 7)}-01`;
}

/** The first day of the month to the last, or to today in the current month. */
function _monthRange(month) {
  const today = istDay();
  const [year, number] = month.split("-").map(Number);
  const last = istDay(new Date(Date.UTC(year, number, 0)));
  return { from: `${month}-01`, to: month === today.slice(0, 7) ? today : last };
}

/** /hisaab on a phone (current month only: the phone draws no month picker). */
export default function MobileHisaab() {
  const t = useT();
  const { lang } = useLang();
  const solo = useSession().me?.shop?.kind === "solo";
  const [params] = useSearchParams();
  const hisaab = useHisaab(undefined, spanOf(params));
  const data = hisaab.data;
  const shop = data?.people.kind === "technicians";

  // The work-type label by its id; an id with no word of its own is written as it is.
  const workLabel = (type) => {
    const word = t(`worktype.${type}`);
    return word === `worktype.${type}` ? type : word;
  };

  const range = data?.totals ? { from: data.totals.from, to: data.totals.to } : null;
  let body = null;
  if (hisaab.isError && !data) {
    body = <LoadFailed onRetry={() => hisaab.refetch()} busy={hisaab.isFetching} />;
  } else if (!data) {
    body = <Loading />;
  } else {
    const totals = data.totals;
    const monthRows = totals?.months ?? [];
    const biggestMonth = Math.max(0, ...monthRows.flatMap((m) => [m.billed, m.cost]));
    const biggestType = Math.max(0, ...data.work_types.map((w) => w.value));
    const biggestPerson = Math.max(0, ...data.people.rows.map((p) => p.value));
    const people = data.people.rows;
    body = (
      <>
        <MCard pad="16" gap="12">
          <div style={HEAD_STACK}>
            <CardTitle17>{t("m.hisaab.total.billed")}</CardTitle17>
            <MetricLg tabular>{money(totals?.billed ?? 0)}</MetricLg>
            <span style={SUB}>{jobsCount(lang, totals?.jobs ?? 0)}</span>
          </div>
          <div style={PAIR}>
            <div style={PAIR_CELL}>
              <span style={PAIR_LABEL}>{t("m.hisaab.total.cost")}</span>
              <MetricMd>{money(totals?.cost ?? 0)}</MetricMd>
            </div>
            <div style={PAIR_CELL_NEXT}>
              <span style={PAIR_LABEL}>
                {t(profitKey(totals?.profit, "m.hisaab.total.profit", "m.hisaab.total.loss"))}
              </span>
              <MetricMd style={isLoss(totals?.profit) ? { color: LOSS_COLOR } : undefined}>
                {profitMoney(totals?.profit ?? 0)}
              </MetricMd>
            </div>
          </div>
        </MCard>
        <MPendingRow
          to="/pending"
          label={t("m.hisaab.pending")}
          amount={data.pending.value}
          jobs={data.pending.jobs}
        />
        <MCard pad="16" gap="12">
          <CardHead title={t("m.hisaab.monthByMonth")} />
          <RangeFilter />
          <MLegend earned={t("m.hisaab.earned")} spent={t("m.hisaab.spent")} />
          {monthRows.map((m) => (
            <MMonthBarRow
              key={m.month}
              label={chartMonth(lang, m.month, "long")}
              labelWidth={shop ? "80" : "56"}
              earned={money(m.billed)}
              spent={money(m.cost)}
              earnedPct={barPct(m.billed, biggestMonth)}
              spentPct={barPct(m.cost, biggestMonth)}
            />
          ))}
        </MCard>
        {totals ? <GlanceCard totals={totals} mobile /> : null}
        {data.work_types.length > 0 ? (
          <MCard pad="16" gap="12">
            <CardHead title={t("m.hisaab.workByType")} subtitle={t("m.hisaab.thisMonth")} />
            {data.work_types.map((row) => (
              <MRankBarRow
                key={row.type}
                label={workLabel(row.type)}
                count={jobsCount(lang, row.jobs)}
                amount={money(row.value)}
                pct={barPct(row.value, biggestType)}
              />
            ))}
          </MCard>
        ) : null}
        {people.length > 0 ? (
          <MCard pad="16" gap="12">
            <CardHead
              title={t(shop ? "m.hisaab.byTechnician" : "m.hisaab.regular")}
              subtitle={t(shop ? "m.hisaab.thisMonth" : "m.hisaab.regularSub")}
            />
            {people.map((row) => (
              <div key={row.id} style={PERSON}>
                <MRankBarRow
                  label={row.name}
                  count={jobsCount(lang, row.jobs)}
                  amount={money(row.value)}
                  pct={barPct(row.value, biggestPerson)}
                />
                {row.cost > 0 ? (
                  <span style={PERSON_MONEY}>
                    {t("m.hisaab.spent")} {money(row.cost)} ·{" "}
                    {t(profitKey(row.profit, "m.hisaab.kept", "job.loss"))}{" "}
                    {profitMoney(row.profit)}
                  </span>
                ) : null}
              </div>
            ))}
          </MCard>
        ) : null}
        <MButton variant="primary" size="56" icon="mic" to="/ask">
          {t("m.hisaab.ask")}
        </MButton>
      </>
    );
  }

  return (
    <MobileShell body={BODY}>
      <MBackLink to={solo ? "/jobs" : "/home"}>{t(solo ? "nav.jobs" : "nav.home")}</MBackLink>
      <div style={TITLE_BLOCK}>
        <PageTitle24>{t("nav.hisaab")}</PageTitle24>
        {range ? <span style={RANGE}>{rangeLabel(lang, range.from, range.to)}</span> : null}
      </div>
      {body}
    </MobileShell>
  );
}
