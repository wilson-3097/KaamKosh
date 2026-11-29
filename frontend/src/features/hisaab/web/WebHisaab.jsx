// /hisaab on the web (en-web-imran-hisaab, en-web-meena-hisaab): the month, four figures, the
// month-by-month chart, two bar tables, and the Ask card (and, for a solo worker, Pending money)
// in the side column. `?month=YYYY-MM` picks the month; none means this month.
import { useSearchParams } from "react-router-dom";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { barPct } from "@/data/derive.js";
import { useHisaab } from "@/data/queries.js";
import PendingMoneyCard from "@/features/money/web/PendingMoneyCard.jsx";
import { translate, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { jobsCount, money, rangeLabel } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";
import { useSession } from "@/session/index.jsx";
import RangeFilter from "../RangeFilter.jsx";
import { spanOf } from "../range.js";
import AskPanel from "./AskPanel.jsx";
import GlanceCard from "./GlanceCard.jsx";
import {
  BarTable,
  chartLabel,
  EmptyLine,
  LoadFailed,
  StillBlocks,
  TwinChart,
} from "./hisaabParts.jsx";

// The two cards of the table pair: each a 360px-basis cell of a wrapping row.
const PAIR = { display: "flex", flexWrap: "wrap", gap: "16px" };
const CELL = { flex: "1 1 360px", minWidth: "0" };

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

/** The Insights page for a solo worker and for a manager: totals over the days chosen. */
export default function WebHisaab() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const [params] = useSearchParams();
  const solo = me?.shop?.kind === "solo";

  const span = spanOf(params);
  const query = useHisaab(undefined, span);
  const data = query.data;
  const totals = data?.totals;

  // The tiles are lifetime; the page's other cards are this month's and the last six months'.
  const range = rangeLabel(lang, totals?.from ?? span.from, totals?.to ?? span.to);
  const subtitle = solo
    ? t("w.hisaab.subtitle", { range })
    : t("w.hisaab.subtitle.shop", { shop: me?.shop?.name ?? "", range });

  const head = <WPageHead title={t("nav.hisaab")} subtitle={subtitle} />;
  const side = (
    <WSide>
      <AskPanel solo={solo} />
      {solo ? <PendingMoneyCard /> : null}
      {totals ? <GlanceCard totals={totals} /> : null}
    </WSide>
  );

  if (!data || !totals) {
    return (
      <WebShell>
        {head}
        <WColumns>
          <WMain>
            {query.isError ? (
              <LoadFailed onRetry={() => query.refetch()} busy={query.isFetching} />
            ) : (
              <StillBlocks heights={[96, 340, 220]} label={t("w.hisaab.loading")} />
            )}
          </WMain>
          {side}
        </WColumns>
      </WebShell>
    );
  }

  const months = totals.months.map((m) => ({
    key: m.month,
    label: chartLabel(lang, m.month),
    earned: m.billed,
    spent: m.cost,
  }));
  const legend = [
    { label: t("w.hisaab.earned"), color: "primary" },
    { label: t("w.hisaab.spent"), color: "orange" },
  ];
  const customers = data.people.kind === "customers";
  const types = barRows(lang, data.work_types, (row) => typeLabel(lang, row.type));
  const people = barRows(lang, data.people.rows, (row) => row.name);
  const when = t("w.hisaab.when.now");

  return (
    <WebShell>
      {head}
      <WColumns>
        <WMain>
          <div
            aria-busy={query.isPlaceholderData ? "true" : undefined}
            style={{ display: "contents" }}
          >
            <WStatGroup>
              <WStatTile
                label={t("w.hisaab.total.billed")}
                value={money(totals.billed)}
                sub={t("w.hisaab.total.billed.hint", { jobs: jobsCount(lang, totals.jobs) })}
                icon="indian-rupee"
                tone="primary"
              />
              <WStatDivider />
              <WStatTile
                label={t("w.hisaab.total.cost")}
                value={money(totals.cost)}
                sub={t("w.hisaab.spent.hint")}
                icon="package"
                tone="warning"
              />
              <WStatDivider />
              <WStatTile
                label={t(profitKey(totals.profit, "w.hisaab.total.profit", "w.hisaab.total.loss"))}
                value={profitMoney(totals.profit)}
                sub={t("w.hisaab.kept.hint")}
                icon="wallet"
                tone="success"
              />
              <WStatDivider />
              <WStatTile
                label={t("w.hisaab.pending")}
                value={money(totals.pending)}
                sub={t("w.hisaab.pending.hint", { jobs: jobsCount(lang, data.pending.jobs) })}
                icon="clock"
                tone="warning"
                to={solo ? "/jobs?filter=pending" : "/home"}
              />
            </WStatGroup>
            <WCard pad="20px" gap="14px">
              <WCardHead title={t("w.hisaab.months.title")} subtitle={t("w.hisaab.months.sub")} />
              <RangeFilter />
              {months.length > 0 ? (
                <>
                  <TwinChart legend={legend} months={months} />
                  <WTableFrame>
                    <WTable minWidth={420} label={t("w.hisaab.months.title")}>
                      <WTHead>
                        <WTh>{t("w.hisaab.month")}</WTh>
                        <WTh align="right">{t("w.hisaab.earned")}</WTh>
                        <WTh align="right">{t("w.hisaab.spent")}</WTh>
                        <WTh align="right">{t("w.hisaab.kept")}</WTh>
                      </WTHead>
                      <tbody>
                        {totals.months.map((m) => (
                          <tr key={m.month}>
                            <WTd>{chartLabel(lang, m.month)}</WTd>
                            <WTd align="right">{money(m.billed)}</WTd>
                            <WTd align="right">{money(m.cost)}</WTd>
                            <WTd align="right">
                              <span style={isLoss(m.profit) ? { color: LOSS_COLOR } : undefined}>
                                {isLoss(m.profit) ? `${t("job.loss")} ` : ""}
                                {profitMoney(m.profit)}
                              </span>
                            </WTd>
                          </tr>
                        ))}
                      </tbody>
                    </WTable>
                  </WTableFrame>
                </>
              ) : (
                <EmptyLine>{t("w.hisaab.noMonths")}</EmptyLine>
              )}
            </WCard>
            <div style={PAIR}>
              <div style={CELL}>
                <WCard pad="20px" gap="14px">
                  <WCardHead
                    title={t("w.hisaab.types.title")}
                    subtitle={t("w.hisaab.types.sub", { when })}
                  />
                  {types.length > 0 ? (
                    <BarTable
                      head={[
                        t("w.hisaab.col.type"),
                        t("w.hisaab.col.jobs"),
                        t("w.hisaab.col.money"),
                      ]}
                      rows={types}
                    />
                  ) : (
                    <EmptyLine>{t("w.hisaab.noWork")}</EmptyLine>
                  )}
                </WCard>
              </div>
              <div style={CELL}>
                <WCard pad="20px" gap="14px">
                  <WCardHead
                    title={t(customers ? "w.hisaab.customers.title" : "w.hisaab.tech.title")}
                    subtitle={
                      customers ? t("w.hisaab.customers.sub") : t("w.hisaab.tech.sub", { when })
                    }
                  />
                  {people.length > 0 ? (
                    <WTableFrame>
                      <WTable
                        minWidth={560}
                        label={t(customers ? "w.hisaab.customers.title" : "w.hisaab.tech.title")}
                      >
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
                          {data.people.rows.map((row) => (
                            <tr key={row.id}>
                              <WTd>{row.name}</WTd>
                              <WTd align="right">{jobsCount(lang, row.jobs)}</WTd>
                              <WTd align="right">{money(row.value)}</WTd>
                              <WTd align="right">{row.cost > 0 ? money(row.cost) : "–"}</WTd>
                              <WTd align="right">
                                {row.cost > 0 ? (
                                  <span
                                    style={isLoss(row.profit) ? { color: LOSS_COLOR } : undefined}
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
                </WCard>
              </div>
            </div>
          </div>
        </WMain>
        {side}
      </WColumns>
    </WebShell>
  );
}
