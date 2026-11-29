// The money summary on the phone: a solo worker's (imran-hisaab) and a manager's (meena-hisaab).
// The two artboards are one skeleton; what differs is who the last card counts (people.kind),
// the back link, and the month label width. U5.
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
import { chartMonth, istDay, jobsCount, money, monthLabel, rangeLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const BODY = { padding: "20px 20px 28px", gap: "14px" };
const TITLE_BLOCK = { display: "flex", flexDirection: "column", gap: "2px" };
const RANGE = { fontSize: "16px", color: "var(--ink-muted)" };
const HEAD_STACK = { display: "flex", flexDirection: "column", gap: "2px" };
const SUB = { fontSize: "16px", color: "var(--ink-muted)" };
const COMPARE = {
  borderTop: "1px dashed var(--line)",
  paddingTop: "10px",
  display: "flex",
  justifyContent: "space-between",
  fontSize: "16px",
};
const COMPARE_LABEL = { color: "var(--ink-muted)" };
const COMPARE_VALUE = { fontWeight: "600" };
const PAIR = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" };
const PAIR_CELL = { display: "flex", flexDirection: "column", gap: "4px" };
const PAIR_CELL_NEXT = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  borderLeft: "1px dashed var(--line)",
  paddingLeft: "16px",
};
const PAIR_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };

/** The month before a "YYYY-MM", as "YYYY-MM-01". */
function monthBefore(month) {
  const [year, number] = month.split("-").map(Number);
  return `${istDay(new Date(Date.UTC(year, number - 2, 1))).slice(0, 7)}-01`;
}

/** The first day of the month to the last, or to today in the current month. */
function monthRange(month) {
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
  const hisaab = useHisaab();
  const data = hisaab.data;
  const shop = data?.people.kind === "technicians";

  // The work-type label by its id; an id with no word of its own is written as it is.
  const workLabel = (type) => {
    const word = t(`worktype.${type}`);
    return word === `worktype.${type}` ? type : word;
  };

  const range = data ? monthRange(data.month) : null;
  let body = null;
  if (hisaab.isError && !data) {
    body = <LoadFailed onRetry={() => hisaab.refetch()} busy={hisaab.isFetching} />;
  } else if (!data) {
    body = <Loading />;
  } else {
    const biggestMonth = Math.max(0, ...data.months.map((m) => m.earned));
    const biggestType = Math.max(0, ...data.work_types.map((w) => w.value));
    const biggestPerson = Math.max(0, ...data.people.rows.map((p) => p.value));
    const people = data.people.rows;
    body = (
      <>
        <MCard pad="20" gap="8">
          <div style={HEAD_STACK}>
            <CardTitle17>{t("m.hisaab.earnedThisMonth")}</CardTitle17>
          </div>
          <MetricLg tabular>{money(data.earned.value)}</MetricLg>
          <span style={SUB}>
            {data.earned.average === null
              ? jobsCount(lang, data.earned.jobs)
              : `${jobsCount(lang, data.earned.jobs)} · ${money(data.earned.average)} ${t("unit.perJob")}`}
          </span>
          <div style={COMPARE}>
            <span style={COMPARE_LABEL}>{monthLabel(lang, monthBefore(data.month))}</span>
            <span style={COMPARE_VALUE}>{money(data.earned.last_month)}</span>
          </div>
        </MCard>
        <MCard pad="20" gap="8">
          <div style={PAIR}>
            <div style={PAIR_CELL}>
              <span style={PAIR_LABEL}>{t("m.hisaab.spent")}</span>
              <MetricMd>{money(data.spent.value)}</MetricMd>
            </div>
            <div style={PAIR_CELL_NEXT}>
              <span style={PAIR_LABEL}>{t("m.hisaab.kept")}</span>
              <MetricMd>{money(data.spent.kept)}</MetricMd>
            </div>
          </div>
        </MCard>
        <MPendingRow
          to="/pending"
          label={t("m.hisaab.pending")}
          amount={data.pending.value}
          jobs={data.pending.jobs}
        />
        <MCard pad="20" gap="14">
          <CardHead title={t("m.hisaab.monthByMonth")} subtitle={t("m.hisaab.last6")} />
          <MLegend earned={t("m.hisaab.earned")} spent={t("m.hisaab.spent")} />
          {data.months.map((m) => (
            <MMonthBarRow
              key={m.month}
              label={chartMonth(lang, m.month, "long")}
              labelWidth={shop ? "80" : "56"}
              earned={money(m.earned)}
              spent={money(m.spent)}
              earnedPct={barPct(m.earned, biggestMonth)}
              spentPct={barPct(m.spent, biggestMonth)}
            />
          ))}
        </MCard>
        {data.work_types.length > 0 ? (
          <MCard pad="20" gap="14">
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
          <MCard pad="20" gap="14">
            <CardHead
              title={t(shop ? "m.hisaab.byTechnician" : "m.hisaab.regular")}
              subtitle={t(shop ? "m.hisaab.thisMonth" : "m.hisaab.regularSub")}
            />
            {people.map((row) => (
              <MRankBarRow
                key={row.id}
                label={row.name}
                count={jobsCount(lang, row.jobs)}
                amount={money(row.value)}
                pct={barPct(row.value, biggestPerson)}
              />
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
