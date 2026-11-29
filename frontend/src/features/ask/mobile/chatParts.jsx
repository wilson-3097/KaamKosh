// The parts only the phone Ask chat draws (lifted from en-imran-chat): the intro card, the two
// kinds of bubble, the answer card with its figures or bars, the suggestion chip and the composer.
import { Icon } from "@/components/ts/Icon.jsx";
import { MRankBarRow } from "@/components/ts/m/MBars.jsx";
import { PANEL_GRADIENT } from "@/components/ts/tokens.js";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { barPct } from "@/data/derive.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { chartMonth, jobsCount, money, rangeLabel } from "@/lib/format.js";

const INTRO = {
  padding: "16px",
  borderRadius: "16px",
  background: PANEL_GRADIENT,
  color: "#ffffff",
  display: "flex",
  gap: "12px",
  alignItems: "flex-start",
  boxShadow: "var(--shadow-md)",
};
const INTRO_MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "36px",
  height: "36px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary)",
};
const INTRO_TEXT = { fontSize: "16px", lineHeight: "1.5", color: "var(--on-shell-muted)" };

/** The dark card at the top of the thread: what the assistant does and does not do. */
export function IntroCard() {
  const t = useT();
  return (
    <div data-part="intro" style={INTRO}>
      <span style={INTRO_MARK}>
        <Icon name="chart-column" size={20} stroke="#ffffff" strokeWidth={1.75} />
      </span>
      <span style={INTRO_TEXT}>{t("m.ask.intro")}</span>
    </div>
  );
}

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
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  padding: "16px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  maxWidth: "92%",
};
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
            {MEASURE[figure.measure] ? t(MEASURE[figure.measure]) : ""}
          </span>
          <span style={FIGURE_VALUE}>{figureText(figure.measure, figure.value)}</span>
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
  const first = (row) => row.values[0] ?? 0;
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
          amount={money(first(row))}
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
  const result = message.result;
  const drawn = result?.kind === "figures" || (result?.kind === "table" && result.rows.length > 0);
  const series = result?.kind === "series" && result.rows.length > 0;
  return (
    <div data-part="answer" data-result={result?.kind ?? "line"} style={ANSWER}>
      <p style={ANSWER_LINE}>{pickLine(lang, message.reply) || message.text}</p>
      {drawn && result.kind === "figures" ? <Figures result={result} /> : null}
      {drawn && result.kind === "table" ? <Bars result={result} /> : null}
      {result?.kind === "compare" ? <Compare result={result} /> : null}
      {series ? <SeriesBars result={result} /> : null}
      {drawn ? <PeriodLine result={result} /> : null}
    </div>
  );
}

const CHIPS = { display: "flex", flexWrap: "wrap", gap: "8px" };
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "44px",
  padding: "0 14px",
  borderRadius: "999px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  fontSize: "16px",
  color: "var(--ink)",
  cursor: "pointer",
};
const CHIP_DOT = {
  width: "8px",
  height: "8px",
  borderRadius: "999px",
  background: "var(--data-coral)",
};

/** The two canned follow-up questions; a tap sends the words on the chip. */
export function Chips({ chips, busy, onPick }) {
  return (
    <div style={CHIPS}>
      {chips.map((chip) => (
        <button
          key={chip}
          type="button"
          className={busy ? "kk-disabled" : "kk-hover-surface"}
          disabled={busy}
          style={CHIP}
          onClick={() => onPick(chip)}
        >
          <span style={CHIP_DOT} />
          {chip}
        </button>
      ))}
    </div>
  );
}

const COMPOSER = {
  flex: "none",
  borderTop: "1px solid var(--line)",
  padding: "12px 20px 20px",
  display: "flex",
  gap: "10px",
  alignItems: "center",
  background: "var(--surface)",
};
const FIELD = { flex: "1", minWidth: "0", display: "flex" };
const INPUT = {
  flex: "1",
  minWidth: "0",
  height: "56px",
  boxSizing: "border-box",
  padding: "0 16px",
  border: "1px solid var(--line-strong)",
  borderRadius: "999px",
  fontFamily: "inherit",
  fontSize: "17px",
};
const MIC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "64px",
  height: "64px",
  flex: "none",
  borderRadius: "999px",
  border: "0",
  background: "var(--primary)",
  boxShadow: "var(--shadow-primary)",
  cursor: "pointer",
};

/**
 * The pinned composer: a pill text box (Enter sends) and the 64px mic. `recording` turns the mic
 * into a stop button. The artboard draws no send button: Enter is the send key.
 */
export function Composer({ value, onChange, onSend, onMic, recording, inputRef }) {
  const t = useT();
  return (
    <form
      className="kk-safe-bottom"
      style={{ ...COMPOSER, "--pb": "20px" }}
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
          value={value}
          placeholder={recording ? t("w.ask.listening") : t("m.ask.placeholder")}
          style={INPUT}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <button
        type="button"
        aria-label={recording ? t("m.ask.stop") : t("action.speak")}
        className={recording ? "kk-pulse" : "kk-hover-primary"}
        style={MIC}
        onClick={onMic}
      >
        <Icon name="mic" size={28} stroke="#ffffff" strokeWidth={2} />
      </button>
    </form>
  );
}
