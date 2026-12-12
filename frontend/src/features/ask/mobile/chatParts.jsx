// The parts only the phone Ask chat draws (lifted from en-imran-chat): the two
// kinds of bubble, the answer card with its figures or bars, the suggestion chip and the composer.
import { Icon } from "@/components/ts/Icon.jsx";
import { MRankBarRow } from "@/components/ts/m/MBars.jsx";
import { IconButton, StateChip } from "@/components/ts/r3/index.ts";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { barPct } from "@/data/derive.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { chartMonth, jobsCount, money, rangeLabel } from "@/lib/format.js";
import { isPending, keptColor, PENDING_TONE } from "../answerState.js";

const USER = {
  alignSelf: "flex-end",
  maxWidth: "82%",
  padding: "12px 16px",
  borderRadius: "16px 16px 4px 16px",
  background: "var(--primary-soft)",
  fontSize: "17px",
  lineHeight: "1.45",
};

/** What the person asked, on the right. */
export function UserBubble({ children }) {
  return (
    <div data-part="question" style={USER}>
      {children}
    </div>
  );
}

const ANSWER = {
  background: "var(--card, var(--surface))",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "4px 16px 16px 16px",
  padding: "14px 16px 16px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  maxWidth: "92%",
};
const ERROR = { ...ANSWER, borderLeft: "4px solid var(--verm)" };
const ANSWER_LINE = { margin: "0", fontSize: "17px", lineHeight: "1.5" };
const FIGURES = { display: "grid", gap: "8px" };
const FIGURE = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  padding: "12px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
};
const FIGURE_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const FIGURE_VALUE = { fontSize: "20px", fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const BARS = { display: "flex", flexDirection: "column", gap: "12px" };
const PERIOD = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};

// The word above each figure of a "figures" answer: the drawn three, then the undrawn measures.
const MEASURE = {
  earned: "m.ask.earned",
  spent: "m.ask.spent",
  kept: "m.ask.kept",
  pending: "m.ask.measure.pending",
  jobs: "m.ask.measure.jobs",
  average: "m.ask.measure.average",
};

/** A figure is money, except a job count. A missing figure is a dash. */
function figureText(measure, value) {
  if (value === null || value === undefined) return "–";
  return measure === "jobs" ? String(value) : money(value);
}

function Figures({ result }) {
  const t = useT();
  const shown = result.figures.slice(0, 3);
  return (
    <div
      data-part="figures"
      style={{
        ...FIGURES,
        gridTemplateColumns: `repeat(${Math.max(1, shown.length)}, minmax(0, 1fr))`,
      }}
    >
      {shown.map((figure) => (
        <div key={figure.measure} style={FIGURE}>
          <span style={FIGURE_LABEL}>
            {figure.measure === "kept" && figure.value < 0
              ? t("r3.ask.state.loss")
              : MEASURE[figure.measure]
                ? t(MEASURE[figure.measure])
                : ""}
          </span>
          <span style={{ ...FIGURE_VALUE, color: keptColor(figure.measure, figure.value) }}>
            {figureText(figure.measure, figure.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** "This month" next to "last month": the two periods' own labels over their figures. */
function Compare({ result }) {
  const { lang } = useLang();
  const sides = [result.now, result.before];
  return (
    <div
      data-part="compare"
      style={{ ...FIGURES, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
    >
      {sides.map((side, index) => (
        <div key={index === 0 ? "now" : "before"} style={FIGURE}>
          <span style={FIGURE_LABEL}>
            {lang === "hi" ? side.period.label_hi : side.period.label_en}
          </span>
          <span style={FIGURE_VALUE}>{figureText(result.measure, side.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Bars({ result }) {
  const t = useT();
  const { lang } = useLang();
  // The API sends work-type ids; an id with no word of its own (or free text) is written as it is.
  // The by-payment table sends received, pending and none: pay.<label> words those.
  const label = (raw) => {
    for (const key of [`worktype.${raw}`, `pay.${raw}`]) {
      const word = t(key);
      if (word !== key) return word;
    }
    return raw;
  };
  const biggest = Math.max(0, ...result.rows.map((row) => row.value));
  return (
    <div data-part="bars" style={BARS}>
      {result.rows.map((row) => (
        <MRankBarRow
          key={row.label}
          label={label(row.label)}
          count={jobsCount(lang, row.jobs)}
          amount={result.measure === "jobs" ? "" : money(row.value)}
          pct={barPct(row.value, biggest)}
        />
      ))}
    </div>
  );
}

/** A "series" answer: one bar per period, the first measure's value. No words are drawn for it. */
function SeriesBars({ result }) {
  const { lang } = useLang();
  const t = useT();
  const first = (row) => Math.abs(row.values[0] ?? 0);
  // a negative "kept" is a loss: the bar stands up and the amount says Loss
  const loss = (row) => result.measures[0] === "kept" && (row.values[0] ?? 0) < 0;
  const biggest = Math.max(0, ...result.rows.map(first));
  return (
    <div data-part="bars" style={BARS}>
      {result.rows.map((row) => (
        <MRankBarRow
          key={row.label}
          label={
            result.unit === "month" && /^\d{4}-\d{2}/.test(row.label)
              ? chartMonth(lang, row.label, "long")
              : row.label
          }
          count=""
          amount={loss(row) ? `${t("job.loss")} ${money(first(row))}` : money(first(row))}
          pct={barPct(first(row), biggest)}
        />
      ))}
    </div>
  );
}

/** The grey calendar line under an answer: the period and how many jobs it counted. */
function PeriodLine({ result }) {
  const t = useT();
  const { lang } = useLang();
  const range = rangeLabel(lang, result.period.from, result.period.to, { year: false });
  const text =
    result.kind === "figures"
      ? t("m.ask.periodFigures", { range, n: result.jobs })
      : t("m.ask.periodTable", {
          range,
          n: result.rows.reduce((sum, row) => sum + row.jobs, 0),
          k: result.rows.length,
        });
  return (
    <span style={PERIOD}>
      <Icon name="calendar" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
      {text}
    </span>
  );
}

/**
 * The answer card: the sentence, then the figures or the bars when the answer has them and the
 * period line. A line-only answer (and the kinds the canvas does not draw) is the sentence alone.
 */
export function AnswerCard({ message }) {
  const { lang } = useLang();
  const t = useT();
  const result = message.result;
  const line = pickLine(lang, message.reply) || message.text;
  const drawn = result?.kind === "figures" || (result?.kind === "table" && result.rows.length > 0);
  const series = result?.kind === "series" && result.rows.length > 0;
  if (!drawn && !series && result?.kind !== "compare") {
    // no result, or one with no rows: not understood, or no data yet
    return (
      <div data-part="answer" data-result="line" style={ERROR}>
        <p style={{ ...ANSWER_LINE, fontWeight: "600", color: "var(--verm)" }}>
          {t("r3.ask.notCaught")}
        </p>
        {line ? <p style={{ ...ANSWER_LINE, color: "var(--muted)" }}>{line}</p> : null}
      </div>
    );
  }
  return (
    <div data-part="answer" data-result={result.kind} style={ANSWER}>
      {isPending(result) ? (
        <div>
          <StateChip label={t("r3.ask.state.pending")} tone={PENDING_TONE} />
        </div>
      ) : null}
      <p style={ANSWER_LINE}>{line}</p>
      {drawn && result.kind === "figures" ? <Figures result={result} /> : null}
      {drawn && result.kind === "table" ? <Bars result={result} /> : null}
      {result?.kind === "compare" ? <Compare result={result} /> : null}
      {series ? <SeriesBars result={result} /> : null}
      {drawn ? <PeriodLine result={result} /> : null}
    </div>
  );
}

const COMPOSER = {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  background: "var(--card, var(--surface))",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "var(--r-pill, 999px)",
  boxShadow: "var(--sh-1, none)",
  padding: "5px 5px 5px 18px",
};
const FIELD = { flex: "1", minWidth: "0", display: "flex" };
const INPUT = {
  flex: "1",
  minWidth: "0",
  height: "44px",
  border: "0",
  background: "none",
  fontFamily: "inherit",
  fontSize: "16px",
};
const ROUND = { width: "44px", height: "44px", borderRadius: "50%", flex: "none" };

/**
 * The typing composer: a pill text box (Enter sends), the send icon and the mic icon. `recording`
 * turns the mic into a stop button. It stands in for the voice bar until the box is left empty.
 */
export function Composer({ value, onChange, onSend, onMic, onBlur, recording, inputRef }) {
  const t = useT();
  return (
    <form
      style={COMPOSER}
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <label style={FIELD}>
        <VisuallyHidden>{t("m.ask.label")}</VisuallyHidden>
        <input
          ref={inputRef}
          type="text"
          enterKeyHint="send"
          autoComplete="off"
          // the box is only shown after the person chose to type
          // biome-ignore lint/a11y/noAutofocus: they just tapped the keyboard button
          autoFocus
          value={value}
          placeholder={recording ? t("w.ask.listening") : t("m.ask.placeholder")}
          style={INPUT}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <IconButton
        icon="send"
        type="submit"
        aria-label={t("voice.panel.send")}
        disabled={!value.trim() || recording}
        style={ROUND}
      />
      <IconButton
        icon="mic"
        pri
        aria-label={recording ? t("m.ask.stop") : t("action.speak")}
        className={recording ? "kk-pulse" : undefined}
        style={{
          ...ROUND,
          background: "var(--field)",
          borderColor: "var(--field)",
          color: "var(--field-ink)",
        }}
        onClick={onMic}
        onMouseDown={(event) => event.preventDefault()}
      />
    </form>
  );
}
