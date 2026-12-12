// The parts of the web Hisaab page (en-web-imran-hisaab, en-web-meena-hisaab) that the Ask page
// answers also draw: the bar table, the legend and twin-bar chart, and the still blocks and the
// failure line of the undrawn states. Pure helpers for the month arithmetic live here too.

import { loadFailedKey } from "@/api/errors.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBarCell, WLegend, WTwinBarChart } from "@/components/ts/w/WBars.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useT } from "@/i18n/index.jsx";
import { chartMonth, money } from "@/lib/format.js";

/** "2026-11" moved by `delta` months. */
export function shiftMonth(key, delta) {
  const [year, month] = String(key).split("-").map(Number);
  const moved = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${moved.getUTCFullYear()}-${String(moved.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The last day of a "YYYY-MM" month, as "YYYY-MM-DD". */
export function lastDayOf(key) {
  const [year, month] = String(key).split("-").map(Number);
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${key}-${String(day).padStart(2, "0")}`;
}

/** A `?month=` value the page accepts: well formed and not after the current month. */
export function validMonth(raw, current) {
  return (
    typeof raw === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) &&
    raw <= current &&
    raw >= shiftMonth(current, -59)
  );
}

/** The months of the select, newest first, from `current` back to `oldest`. */
export function monthKeys(current, oldest) {
  const keys = [];
  let key = current;
  // The cap only guards against a malformed `oldest`.
  while (key >= oldest && keys.length < 60) {
    keys.push(key);
    key = shiftMonth(key, -1);
  }
  return keys;
}

const NAME = { fontWeight: "500" };
const COUNT = { color: "var(--ink-muted)", whiteSpace: "nowrap" };

/**
 * The three-column table of Work by type, Regular customers, Jobs by technician and the table
 * answers of Ask. head: the three column words; rows: [{ key, label, count, value, pct }] with
 * count and value ready-made text and pct the share of the largest value (0 to 100). minWidth: a
 * WTable width (300 fits a narrow card).
 */
export function BarTable({ label, head, rows, minWidth = 420 }) {
  return (
    <WTableFrame>
      <WTable minWidth={minWidth} label={label}>
        <WTHead>
          <WTh>{head[0]}</WTh>
          <WTh>{head[1]}</WTh>
          <WTh>{head[2]}</WTh>
        </WTHead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <WTd>
                <span style={NAME}>{row.label}</span>
              </WTd>
              <WTd>
                <span style={COUNT}>{row.count}</span>
              </WTd>
              <WTd>
                <WBarCell pct={row.pct} value={row.value} />
              </WTd>
            </tr>
          ))}
        </tbody>
      </WTable>
    </WTableFrame>
  );
}

/**
 * The legend and the twin-bar chart under it. legend: [{ label, color }]; months: [{ key, label,
 * earned, spent }] oldest first with rupee numbers; the texts over the bars are made here unless
 * a month brings its own earnedText / spentText.
 */
export function TwinChart({ legend, months }) {
  return (
    <>
      <WLegend items={legend} />
      <WTwinBarChart
        months={months.map((m) => ({
          ...m,
          earnedText: m.earnedText ?? money(m.earned),
          spentText: m.spent == null ? null : (m.spentText ?? money(m.spent)),
        }))}
      />
    </>
  );
}

/** The short month of a "YYYY-MM" key, as the web chart draws it ("Jun", "सितं"). */
export function chartLabel(lang, key) {
  return chartMonth(lang, key, "short");
}

// Not drawn: a still block in the shape of the content while a page loads (nothing pulses).
const STILL = { background: "var(--surface-subtle)", borderRadius: "8px" };
const BLOCKS = { display: "flex", flexDirection: "column", gap: "16px" };

/** Still blocks in the shape of a card column, `role="status" aria-busy`. */
export function StillBlocks({ heights, label }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} style={BLOCKS}>
      {heights.map((height, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of identical blocks
        <div key={index} style={{ ...STILL, height: `${height}px` }} />
      ))}
    </div>
  );
}

// Not drawn: the empty list line (14px muted, where the list would be).
const EMPTY = { fontSize: "14px", color: "var(--ink-muted)" };
/** One muted line in the place of an empty list. */
export function EmptyLine({ children }) {
  return <span style={EMPTY}>{children}</span>;
}

// Not drawn: a failed load with nothing to show, and a failed send (the same line).
const FAILED = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px" };
const FAILED_LINE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
/** The error line of a web page: a danger line with `triangle-alert` 16, `role="alert"`. */
export function ErrorLine({ children }) {
  return (
    <span role="alert" style={FAILED_LINE}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </span>
  );
}

/** "Could not load this." and a secondary Retry. */
export function LoadFailed({ error, onRetry, busy }) {
  const t = useT();
  return (
    <div style={FAILED}>
      <ErrorLine>{t(loadFailedKey(error))}</ErrorLine>
      <WButton variant="secondary" size={32} busy={busy} onClick={onRetry}>
        {t("action.retry")}
      </WButton>
    </div>
  );
}
