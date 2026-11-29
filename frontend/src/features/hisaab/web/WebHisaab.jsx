// /hisaab on the web (en-web-imran-hisaab, en-web-meena-hisaab): the month, four figures, the
// month-by-month chart, two bar tables, and the Ask card (and, for a solo worker, Pending money)
// in the side column. `?month=YYYY-MM` picks the month; none means this month.
import { useSearchParams } from "react-router-dom";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WMonthSelect } from "@/components/ts/w/WFilters.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WStatDivider, WStatGroup, WStatTile } from "@/components/ts/w/WStats.jsx";
import { barPct } from "@/data/derive.js";
import { useHisaab } from "@/data/queries.js";
import PendingMoneyCard from "@/features/money/web/PendingMoneyCard.jsx";
import { translate, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { istDay, jobsCount, money, monthLabel, monthYearLong, rangeLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import AskPanel from "./AskPanel.jsx";
import {
  BarTable,
  chartLabel,
  EmptyLine,
  LoadFailed,
  lastDayOf,
  monthKeys,
  StillBlocks,
  shiftMonth,
  TwinChart,
  validMonth,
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

/** The Hisaab page for a solo worker and for a manager. */
export default function WebHisaab() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const [params, setParams] = useSearchParams();
  const solo = me?.shop?.kind === "solo";

  // "This month" comes from the answer for no month, so the select never lists a future month.
  const nowQuery = useHisaab(undefined);
  const current = nowQuery.data?.month ?? istDay().slice(0, 7);
  const asked = params.get("month");
  const month = validMonth(asked, current) ? asked : current;
  const query = useHisaab(month === current ? undefined : month);
  const data = query.data;

  const oldest = nowQuery.data?.months?.[0]?.month ?? month;
  // "YYYY-MM" keys sort as text; the earlier of the two is the first of the list.
  const keys = monthKeys(current, [oldest, month].sort()[0]);
  const options = keys.map((key) => ({ value: key, label: monthYearLong(lang, `${key}-01`) }));
  const pick = (value) => setParams(value === current ? {} : { month: value });

  // Labels follow the month the figures belong to, so they never sit over another month's numbers.
  const shown = data?.month ?? month;
  const isCurrent = shown === current;
  const from = `${shown}-01`;
  const to = isCurrent ? istDay() : lastDayOf(shown);
  const range = rangeLabel(lang, from, to);
  const subtitle = solo
    ? t("w.hisaab.subtitle", { range })
    : t("w.hisaab.subtitle.shop", { shop: me?.shop?.name ?? "", range });

  const picker = (
    <WMonthSelect value={month} onChange={pick} options={options} label={t("w.hisaab.month")} />
  );
  const head = <WPageHead title={t("nav.hisaab")} subtitle={subtitle} actions={picker} />;
  const side = (
    <WSide>
      <AskPanel solo={solo} />
      {solo ? <PendingMoneyCard /> : null}
    </WSide>
  );

  if (!data) {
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

  const prevKey = shiftMonth(shown, -1);
  const prev = money(data.earned.last_month);
  const prevMonth = chartLabel(lang, prevKey);
  const jobs = jobsCount(lang, data.earned.jobs);
  const earnedHint =
    data.earned.average === null || data.earned.average === undefined
      ? t("w.hisaab.earned.hintNoAvg", { jobs, prevMonth, prev })
      : t("w.hisaab.earned.hint", { jobs, avg: money(data.earned.average), prevMonth, prev });
  const earnedLabel = isCurrent
    ? t("w.hisaab.earned.month")
    : t("w.hisaab.earned.in", { month: monthLabel(lang, from) });
  const when = isCurrent ? t("w.hisaab.when.now") : monthYearLong(lang, from);

  const months = data.months.map((m) => ({
    key: m.month,
    label: chartLabel(lang, m.month),
    earned: m.earned,
    spent: m.spent,
  }));
  const legend = [
    { label: t("w.hisaab.earned"), color: "primary" },
    { label: t("w.hisaab.spent"), color: "orange" },
  ];
  const customers = data.people.kind === "customers";
  const types = barRows(lang, data.work_types, (row) => typeLabel(lang, row.type));
  const people = barRows(lang, data.people.rows, (row) => row.name);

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
                label={earnedLabel}
                value={money(data.earned.value)}
                sub={earnedHint}
                icon="indian-rupee"
                tone="primary"
              />
              <WStatDivider />
              <WStatTile
                label={t("w.hisaab.spent")}
                value={money(data.spent.value)}
                sub={t("w.hisaab.spent.hint")}
                icon="package"
                tone="warning"
              />
              <WStatDivider />
              <WStatTile
                label={t("w.hisaab.kept")}
                value={money(data.spent.kept)}
                sub={t("w.hisaab.kept.hint")}
                icon="wallet"
                tone="success"
              />
              <WStatDivider />
              <WStatTile
                label={t("w.hisaab.pending")}
                value={money(data.pending.value)}
                sub={t("w.hisaab.pending.hint", { jobs: jobsCount(lang, data.pending.jobs) })}
                icon="clock"
                tone="warning"
                to={solo ? "/jobs?filter=pending" : "/home"}
              />
            </WStatGroup>
            <WCard pad="20px" gap="14px">
              <WCardHead title={t("w.hisaab.months.title")} subtitle={t("w.hisaab.months.sub")} />
              {months.length > 0 ? (
                <TwinChart legend={legend} months={months} />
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
                    <BarTable
                      head={[
                        t(customers ? "w.hisaab.col.customer" : "w.hisaab.col.technician"),
                        t("w.hisaab.col.jobs"),
                        t("w.hisaab.col.money"),
                      ]}
                      rows={people}
                    />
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
