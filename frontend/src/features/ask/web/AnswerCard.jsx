// The thread of the web Ask page (en-web-imran-ask): the question bubble, the answer card with its
// figures, bar table or twin-bar chart and the period line, and the not-available card of a
// line-only answer. A comparison (not drawn) is two figure tiles.
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { StateChip } from "@/components/ts/r3/index.ts";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { barPct } from "@/data/derive.js";
import { KEYS } from "@/data/keys.js";
import { BarTable, TwinChart } from "@/features/hisaab/web/hisaabParts.jsx";
import { pickLine, translate, useLang, useT } from "@/i18n/index.jsx";
import { chartMonth, istDay, jobsCount, money, monthDay, rangeLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { isPending, keptColor, PENDING_TONE } from "../answerState.js";

const BUBBLE = {
  alignSelf: "flex-end",
  maxWidth: "70%",
  padding: "10px 14px",
  borderRadius: "12px 12px 4px 12px",
  background: "var(--primary-soft)",
  fontSize: "15px",
  lineHeight: "1.5",
};
const LINE = { margin: "0", fontSize: "15px", lineHeight: "1.55" };
const TILES = { display: "flex", flexWrap: "wrap", gap: "8px" };
const TILE = {
  flex: "1 1 140px",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  padding: "14px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
};
const TILE_LABEL = { fontSize: "13px", color: "var(--ink-muted)" };
const TILE_VALUE = { fontSize: "24px", fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const PERIOD = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const UNAVAILABLE_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const UNAVAILABLE_TEXT = { fontSize: "15px", lineHeight: "1.5" };

/** What the person asked, on the right. */
export function UserBubble({ children }) {
  return (
    <div data-part="question" style={BUBBLE}>
      {children}
    </div>
  );
}

/** A figure is money, except a count of jobs; a missing figure is a dash. */
function figureText(measure, value) {
  if (value === null || value === undefined) return "–";
  return measure === "jobs" ? String(value) : money(value);
}

// The word of each measure: the drawn Earned / Spent / Kept, then the undrawn three.
const MEASURE = {
  earned: "w.hisaab.earned",
  spent: "w.ask.spent",
  kept: "w.hisaab.kept",
  pending: "w.ask.measure.pending",
  jobs: "w.ask.measure.jobs",
  average: "w.ask.measure.average",
};
// The word of a measure in a chart legend: money spent on parts is the drawn legend word.
const LEGEND = { ...MEASURE, spent: "w.hisaab.spent" };

function Tiles({ tiles }) {
  return (
    <div data-part="figures" style={TILES}>
      {tiles.map((tile) => (
        <div key={tile.key} style={TILE}>
          <span style={TILE_LABEL}>{tile.label}</span>
          <span style={{ ...TILE_VALUE, color: tile.color }}>{tile.value}</span>
        </div>
      ))}
    </div>
  );
}

/** The period without its year, as the artboard draws it ("Oct 1 – 31", "1 – 31 अक्टूबर"). */
function rangeOf(lang, period) {
  return rangeLabel(lang, period.from, period.to, { year: false });
}

function PeriodLine({ children }) {
  return (
    <span style={PERIOD}>
      <Icon name="calendar" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
      {children}
    </span>
  );
}

/** A row label of a table answer: a work type id or a payment word is worded, a name stays. */
function rowLabel(lang, label) {
  for (const key of [`worktype.${label}`, `pay.${label}`]) {
    const word = translate(lang, key);
    if (word !== key) return word;
  }
  return label;
}

/** A bucket label of a series: a month key, a week's Monday, else as sent. */
function bucketLabel(lang, label) {
  if (/^\d{4}-\d{2}$/.test(label)) return chartMonth(lang, label, "short");
  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) return monthDay(lang, label, { short: true });
  return label;
}

function Figures({ result }) {
  const t = useT();
  const tiles = result.figures.map((figure) => ({
    key: figure.measure,
    label:
      figure.measure === "kept" && figure.value < 0
        ? t("r3.ask.state.loss")
        : t(MEASURE[figure.measure] ?? MEASURE.earned),
    value: figureText(figure.measure, figure.value),
    color: keptColor(figure.measure, figure.value),
  }));
  return <Tiles tiles={tiles} />;
}

function Table({ result }) {
  const t = useT();
  const { lang } = useLang();
  const biggest = Math.max(0, ...result.rows.map((row) => row.value));
  const rows = result.rows.map((row, index) => ({
    key: `${row.label}-${index}`,
    label: rowLabel(lang, row.label),
    count: jobsCount(lang, row.jobs),
    value: money(row.value),
    pct: barPct(row.value, biggest),
  }));
  const { me } = useSession();
  const summary = useQuery({
    queryKey: KEYS.summary,
    queryFn: () => api.summary(),
    enabled: me?.user?.role === "manager",
  });
  const byType = result.rows.every(
    (row) =>
      row.label === "other" || translate(lang, `worktype.${row.label}`) !== `worktype.${row.label}`,
  );
  const byPayment = result.rows.every((row) => ["received", "pending", "none"].includes(row.label));
  const names = new Set((summary.data?.by_technician ?? []).map((tech) => tech.name));
  const byTechnician =
    me?.user?.role === "manager" &&
    result.rows.length > 0 &&
    result.rows.every((row) => names.has(row.label));
  let first = "w.hisaab.col.customer";
  if (byType) first = "w.hisaab.col.type";
  else if (byPayment) first = "reply.fact.payment";
  else if (byTechnician) first = "w.hisaab.col.technician";
  return (
    <BarTable head={[t(first), t("w.hisaab.col.jobs"), t("w.hisaab.col.money")]} rows={rows} />
  );
}

function Series({ result }) {
  const t = useT();
  const { lang } = useLang();
  const [first, second] = result.measures;
  // a negative "kept" is a loss: its bar stands up like any other and its label says Loss
  const lossy = (measure, v) => measure === "kept" && v < 0;
  const months = result.rows.map((row) => ({
    key: row.label,
    label: bucketLabel(lang, row.label),
    earned: Math.abs(row.values[0] ?? 0),
    spent: second ? Math.abs(row.values[1] ?? 0) : null,
    earnedText: lossy(first, row.values[0])
      ? `${t("job.loss")} ${money(Math.abs(row.values[0]))}`
      : figureText(first, row.values[0] ?? 0),
    spentText: second ? figureText(second, row.values[1] ?? 0) : "",
  }));
  const legend = result.measures.slice(0, 2).map((measure, index) => ({
    label: t(LEGEND[measure] ?? LEGEND.earned),
    color: index === 0 ? "primary" : "orange",
  }));
  return <TwinChart legend={legend} months={months} />;
}

function Compare({ result }) {
  const { lang } = useLang();
  const tiles = [result.now, result.before].map((side, index) => ({
    key: index === 0 ? "now" : "before",
    label: lang === "hi" ? side.period.label_hi : side.period.label_en,
    value: figureText(result.measure, side.value),
  }));
  return <Tiles tiles={tiles} />;
}

/** The grey calendar line under an answer: the period and what it counted. */
function Period({ result }) {
  const t = useT();
  const { lang } = useLang();
  const range = rangeOf(lang, result.period);
  if (result.kind === "figures") {
    return <PeriodLine>{t("w.ask.period.figures", { range, n: result.jobs })}</PeriodLine>;
  }
  if (result.kind === "table") {
    const n = result.rows.reduce((sum, row) => sum + row.jobs, 0);
    return <PeriodLine>{t("w.ask.period.table", { range, n })}</PeriodLine>;
  }
  // A series of months whose last month is this one says so ("Nov runs to today").
  const last = result.rows[result.rows.length - 1]?.label;
  const runs = result.unit === "month" && last === istDay().slice(0, 7);
  return (
    <PeriodLine>
      {runs ? t("w.ask.period.series", { range, month: chartMonth(lang, last, "long") }) : range}
    </PeriodLine>
  );
}

/**
 * One answer of the assistant. A figures, table, series or comparison answer is the sentence and
 * its visual and its period; a line only (no result, or a table with no rows) is the
 * not-available card.
 */
export function AnswerCard({ message }) {
  const { lang } = useLang();
  const t = useT();
  const result = message.result;
  const line = pickLine(lang, message.reply) || message.text;
  const drawn =
    result &&
    (result.kind === "figures" ||
      result.kind === "compare" ||
      (result.kind === "table" && result.rows.length > 0) ||
      (result.kind === "series" && result.rows.length > 0));
  if (!drawn) {
    // no result at all, or one with no rows: the question was not understood or has no data yet
    return (
      <WCard
        narrow
        pad="16px"
        gap="6px"
        data-part="answer"
        data-result="line"
        style={{ borderLeft: "4px solid var(--verm)" }}
      >
        <div style={UNAVAILABLE_ROW}>
          <Icon name="circle-help" size={18} stroke="var(--verm)" strokeWidth={1.75} />
          <span style={{ ...UNAVAILABLE_TEXT, fontWeight: "600", color: "var(--verm)" }}>
            {t("r3.ask.notCaught")}
          </span>
        </div>
        {line ? <span style={{ ...UNAVAILABLE_TEXT, color: "var(--muted)" }}>{line}</span> : null}
      </WCard>
    );
  }
  return (
    <WCard narrow pad="18px" gap="12px" data-part="answer" data-result={result.kind}>
      {isPending(result) ? (
        <div>
          <StateChip label={t("r3.ask.state.pending")} tone={PENDING_TONE} />
        </div>
      ) : null}
      <p style={LINE}>{line}</p>
      {result.kind === "figures" ? <Figures result={result} /> : null}
      {result.kind === "table" ? <Table result={result} /> : null}
      {result.kind === "series" ? <Series result={result} /> : null}
      {result.kind === "compare" ? <Compare result={result} /> : null}
      {result.kind === "compare" ? null : <Period result={result} />}
    </WCard>
  );
}
