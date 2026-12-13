// /hisaab on the web (R3 insights.web): full-width bands so no column is left short. The headline and the
// earned - spent = kept ledger beside the Ask card, the six bars (tap one to pick the month, `?month=YYYY-MM`),
// Still to collect, then Work by type and the people table, each sized to its content. No ?month= is "this month"
// (the last 30 days in its first week).
import { useState } from "react";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { barPct } from "@/data/derive.js";
import { useSummary } from "@/data/queries.js";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import ActionsCard from "@/features/community/ActionsCard.tsx";
import { translate, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { jobsCount, money } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";
import { useSession } from "@/session/index.jsx";
import { Book, Hero, Legend, MonthChart, StillToCollect, useRangeLine } from "../InsightsParts.tsx";
import { useInsights } from "../insightsModel.ts";
import AskPanel from "./AskPanel.jsx";
import GlanceCard from "./GlanceCard.jsx";
import { BarTable, EmptyLine, LoadFailed, StillBlocks } from "./hisaabParts.jsx";

// Bands: the headline beside the Ask card, then the bars, Still to collect, and the tables pair.
// Each row wraps by its own basis (no media query) and its cells size to their content.
// The page is capped and centred so a 1920 screen has no gulf between the headline and Ask.
const PAGE = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  minWidth: "0",
  width: "100%",
  maxWidth: "1360px",
  margin: "0 auto",
};
const ROW = { display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "start" };
const STACK = { display: "flex", flexDirection: "column", gap: "16px", minWidth: "0" };
const GROW = { flex: "1 1 auto" };
const STRETCH = { display: "grid", flex: "1 1 340px", minWidth: "0" };
// People shown before "Show all": as many rows as Work by type, between 3 and 6.
const firstPeople = (types) => Math.min(6, Math.max(3, types));

/** The label of a work type: `worktype.<id>`, else "Other work". */
function typeLabel(lang, id) {
  const key = `worktype.${id}`;
  const word = translate(lang, key);
  return word === key ? translate(lang, "worktype.other") : word;
}

/** The rows of a bar table: bars are the share of the largest money in the table. */
function barRows(lang, rows, labelOf) {
  const biggest = Math.max(0, ...rows.map((row) => row.value));
  return rows.map((row, index) => ({
    key: `${row.id ?? row.type}-${index}`,
    label: labelOf(row),
    count: jobsCount(lang, row.jobs),
    value: money(row.value),
    pct: barPct(row.value, biggest),
  }));
}

/** The Insights page for a solo worker and for a manager. */
export default function WebHisaab() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const solo = me?.shop?.kind === "solo";
  const ins = useInsights();
  const summary = useSummary();
  const [remindFor, setRemindFor] = useState(null);
  const [allPeople, setAllPeople] = useState(false);
  const data = ins.view.data;
  const chart = ins.chart.data;
  const range = useRangeLine(data?.month, ins.thirty, ins.today);

  const ask = (
    <div style={STRETCH}>
      <AskPanel solo={solo} />
    </div>
  );
  const still = <StillToCollect wide onRemind={setRemindFor} />;
  const dialog = (
    <BillDialog
      open={remindFor !== null}
      onClose={() => setRemindFor(null)}
      jobId={remindFor}
      kind="remind"
    />
  );

  if (!data || !chart) {
    return (
      <WebShell>
        {/* Same slots as the loaded page, so Still to collect and Ask keep their place when the data lands. */}
        <div style={PAGE}>
          <ActionsCard />
          <div style={ROW}>
            <div style={{ flex: "3 1 520px", minWidth: "0" }}>
              {ins.view.isError || ins.chart.isError ? (
                <LoadFailed
                  error={ins.view.error ?? ins.chart.error}
                  onRetry={() => {
                    ins.view.refetch();
                    ins.chart.refetch();
                  }}
                  busy={ins.view.isFetching || ins.chart.isFetching}
                />
              ) : (
                <StillBlocks heights={[96, 340]} label={t("w.hisaab.loading")} />
              )}
            </div>
            {ask}
          </div>
          {null}
          {/* Offline, the load-failure line above already says it: Still to collect would say it twice. */}
          {(ins.view.isError || ins.chart.isError) && summary.isError ? null : still}
          {null}
        </div>
        {dialog}
      </WebShell>
    );
  }

  const customers = data.people.kind === "customers";
  const types = barRows(lang, data.work_types, (row) => typeLabel(lang, row.type));
  const people = barRows(lang, data.people.rows, (row) => row.name);
  const first = firstPeople(types.length);
  const peopleShown = allPeople ? data.people.rows : data.people.rows.slice(0, first);
  const when = t("w.hisaab.when.now");
  const none = data.earned.value === 0 && data.spent.value === 0;
  const peopleTitle = t(customers ? "w.hisaab.customers.title" : "w.hisaab.tech.title");

  return (
    <WebShell>
      <div aria-busy={ins.view.isPlaceholderData ? "true" : undefined} style={PAGE}>
        <ActionsCard />
        <div style={ROW}>
          <div style={{ flex: "3 1 520px", minWidth: "0" }}>
            <p style={{ margin: 0, fontSize: "var(--t15)", color: "var(--ink-muted)" }}>{range}</p>
            <Hero
              h={{
                earned: data.earned.value,
                spent: data.spent.value,
                month: data.month,
                current: chart.month,
                thirty: ins.thirty,
              }}
            />
            <Book data={data} none={none} />
            {chart.totals ? <GlanceCard strip totals={chart.totals} /> : null}
          </div>
          {ask}
        </div>
        <WCard pad="20px" gap="14px">
          <WCardHead title={t("r3.insights.eachMonth")} subtitle={t("r3.insights.pickMonth")} />
          <Legend />
          <MonthChart months={chart.months} selected={ins.selected} onPick={ins.pick} />
        </WCard>
        {still}
        <div style={ROW}>
          <div style={{ ...STACK, flex: "1 1 340px" }}>
            <WCard pad="20px" gap="14px" style={GROW}>
              <WCardHead
                title={t("w.hisaab.types.title")}
                subtitle={t("w.hisaab.types.sub", { when })}
              />
              {types.length > 0 ? (
                <BarTable
                  minWidth={300}
                  head={[t("w.hisaab.col.type"), t("w.hisaab.col.jobs"), t("w.hisaab.col.money")]}
                  rows={types}
                />
              ) : (
                <EmptyLine>{t("w.hisaab.noWork")}</EmptyLine>
              )}
            </WCard>
          </div>
          <div style={{ ...STACK, flex: "2 1 520px" }}>
            <WCard pad="20px" gap="14px" style={GROW}>
              <WCardHead
                title={peopleTitle}
                subtitle={
                  customers ? t("w.hisaab.customers.sub") : t("w.hisaab.tech.sub", { when })
                }
              />
              {people.length > 0 ? (
                <WTableFrame>
                  <WTable minWidth={480} label={peopleTitle}>
                    <WTHead>
                      <WTh>
                        {t(customers ? "w.hisaab.col.customer" : "w.hisaab.col.technician")}
                      </WTh>
                      <WTh align="right">{t("w.hisaab.col.jobs")}</WTh>
                      <WTh align="right">{t("w.hisaab.earned")}</WTh>
                      <WTh align="right">{t("w.hisaab.spent")}</WTh>
                      <WTh align="right">{t("w.hisaab.kept")}</WTh>
                    </WTHead>
                    <tbody>
                      {peopleShown.map((row) => (
                        <tr key={row.id}>
                          <WTd>{row.name}</WTd>
                          <WTd align="right">{jobsCount(lang, row.jobs)}</WTd>
                          <WTd align="right">{money(row.value)}</WTd>
                          <WTd align="right">{row.cost > 0 ? money(row.cost) : "–"}</WTd>
                          <WTd align="right">
                            {row.cost > 0 ? (
                              <span
                                style={{
                                  whiteSpace: "nowrap",
                                  ...(isLoss(row.profit) ? { color: LOSS_COLOR } : null),
                                }}
                              >
                                {isLoss(row.profit) ? `${t("job.loss")} ` : ""}
                                {profitMoney(row.profit)}
                              </span>
                            ) : (
                              "–"
                            )}
                          </WTd>
                        </tr>
                      ))}
                    </tbody>
                  </WTable>
                </WTableFrame>
              ) : (
                <EmptyLine>{t("w.hisaab.noPeople")}</EmptyLine>
              )}
              {data.people.rows.length > first && !allPeople ? (
                <div>
                  <WButton variant="secondary" size={32} onClick={() => setAllPeople(true)}>
                    {t("r3.jobs.showAll")}
                  </WButton>
                </div>
              ) : null}
            </WCard>
          </div>
        </div>
      </div>
      {dialog}
    </WebShell>
  );
}
