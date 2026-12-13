// The money summary on the phone (R3 insights.mob): sticky month pills, the headline, the ledger, the bars,
// Still to collect, then the work-type and people cards. `?month=` picks the month (a pill or a bar).
import { useState } from "react";
import { MRankBarRow } from "@/components/ts/m/MBars.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { CardHead } from "@/components/ts/m/MTitles.jsx";
import { barPct } from "@/data/derive.js";
import BillSheet from "@/features/bill/mobile/BillSheet.jsx";
import ActionsCard from "@/features/community/ActionsCard.tsx";
import { LoadFailed, Loading } from "@/features/home/mobile/homeParts.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { jobsCount, money } from "@/lib/format.js";
import { profitKey, profitMoney } from "@/lib/profit.js";
import {
  Book,
  Hero,
  Legend,
  MonthChart,
  MonthTabs,
  StillToCollect,
  useRangeLine,
} from "../InsightsParts.tsx";
import { useInsights } from "../insightsModel.ts";
import GlanceCard from "../web/GlanceCard.jsx";

const BODY = { padding: "0 16px 24px", gap: "14px" };
const PERSON = { display: "flex", flexDirection: "column", gap: "4px" };
const PERSON_MONEY = { fontSize: "14px", color: "var(--ink-muted)" };

/** /hisaab on a phone. */
export default function MobileHisaab() {
  const t = useT();
  const { lang } = useLang();
  const ins = useInsights();
  const [remindFor, setRemindFor] = useState(null);
  const data = ins.view.data;
  const chart = ins.chart.data;
  const range = useRangeLine(data?.month, ins.thirty, ins.today);
  const shop = data?.people.kind === "technicians";

  // The work-type label by its id; an id with no word of its own is written as it is.
  const workLabel = (type) => {
    const word = t(`worktype.${type}`);
    return word === `worktype.${type}` ? type : word;
  };

  let body;
  if ((ins.view.isError || ins.chart.isError) && !(data && chart)) {
    body = (
      <LoadFailed
        error={ins.view.error ?? ins.chart.error}
        onRetry={() => {
          ins.view.refetch();
          ins.chart.refetch();
        }}
        busy={ins.view.isFetching || ins.chart.isFetching}
      />
    );
  } else if (!data || !chart) {
    body = <Loading />;
  } else {
    const none = data.earned.value === 0 && data.spent.value === 0;
    const biggestType = Math.max(0, ...data.work_types.map((w) => w.value));
    const biggestPerson = Math.max(0, ...data.people.rows.map((p) => p.value));
    const people = data.people.rows;
    body = (
      <>
        <MonthTabs months={chart.months} selected={ins.selected} onPick={ins.pick} />
        <div>
          <p style={{ margin: 0, fontSize: "var(--t15)", color: "var(--ink-muted)" }}>{range}</p>
          <Hero
            mobile
            h={{
              earned: data.earned.value,
              spent: data.spent.value,
              month: data.month,
              current: chart.month,
              thirty: ins.thirty,
            }}
          />
          <Book mobile data={data} none={none} />
        </div>
        <MCard pad="16" gap="12">
          <CardHead title={t("r3.insights.eachMonthShort")} />
          <Legend />
          <MonthChart compact months={chart.months} selected={ins.selected} onPick={ins.pick} />
        </MCard>
        <StillToCollect mobile onRemind={setRemindFor} />
        {chart.totals ? <GlanceCard totals={chart.totals} mobile /> : null}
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
      </>
    );
  }

  return (
    <MobileShell body={BODY}>
      <div style={{ paddingTop: 16 }}>
        <MButton variant="primary" size="56" icon="mic" to="/ask">
          {t("m.hisaab.ask")}
        </MButton>
      </div>
      <ActionsCard />
      {body}
      <BillSheet
        open={remindFor !== null}
        onClose={() => setRemindFor(null)}
        jobId={remindFor}
        kind="remind"
      />
    </MobileShell>
  );
}
