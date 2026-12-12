// The left pane of the web Ask page: earlier questions by day, like a list of conversations. Closed until asked
// for. A tap adds that question and its answer to the thread; a second tap takes them out again.
import { useLang } from "@/i18n/index.jsx";
import { dayLabel, istDay } from "@/lib/format.js";

const PANE = {
  flex: "0 0 240px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  paddingRight: "16px",
  borderRight: "1px solid var(--line)",
  maxHeight: "70dvh",
  overflowY: "auto",
};
const DAY = { fontSize: "12px", fontWeight: "600", color: "var(--ink-muted)", margin: "0" };
const ITEM = {
  display: "block",
  width: "100%",
  textAlign: "left",
  padding: "8px 10px",
  borderRadius: "8px",
  border: "1px solid transparent",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  lineHeight: "1.4",
  cursor: "pointer",
};
const ITEM_ON = { ...ITEM, background: "var(--primary-soft)", borderColor: "var(--line)" };

/** @param {{ questions: { id: number, text: string, at: string }[], shown: Set<number>, onToggle: (id: number) => void, label: string }} props */
export default function HistoryPane({ questions, shown, onToggle, label }) {
  const { lang } = useLang();
  const days = [];
  for (const q of questions) {
    const day = Number.isNaN(Date.parse(q.at)) ? "" : istDay(q.at);
    const last = days[days.length - 1];
    if (last && last.day === day) last.items.push(q);
    else days.push({ day, items: [q] });
  }
  return (
    <nav aria-label={label} style={PANE}>
      {days.map(({ day, items }) => (
        <div key={day || "none"} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {day ? <h3 style={DAY}>{dayLabel(lang, day)}</h3> : null}
          {items.map((q) => (
            <button
              key={q.id}
              type="button"
              aria-pressed={shown.has(q.id)}
              onClick={() => onToggle(q.id)}
              className="kk-btn-reset kk-hover-surface"
              style={shown.has(q.id) ? ITEM_ON : ITEM}
            >
              {q.text}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
