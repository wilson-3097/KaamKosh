// The Insights filter: last six months (default), a month, or any days between two dates.
import { useSearchParams } from "react-router-dom";
import { useT } from "@/i18n/index.jsx";
import { istDay } from "@/lib/format.js";
import { paramsFor, spanOf } from "./range.js";

const BOX = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };
const CONTROL = {
  minHeight: "40px",
  padding: "0 10px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
};
const DATE_LABEL = { display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "14px" };

const PILL = {
  minHeight: "40px",
  padding: "0 14px",
  borderRadius: "999px",
  border: "1px solid var(--line-strong)",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
};
const PILL_ON = { ...PILL, background: "var(--primary-soft)", borderColor: "var(--primary)" };

/** Last 6 months (default) or two dates of your own; the address holds the choice (see range.js). */
export default function RangeFilter() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const today = istDay();
  const span = spanOf(params, today);
  const custom = span.kind === "custom";
  const setDays = (next) => setParams({ from: next.from, to: next.to });

  return (
    <div style={BOX}>
      <button
        type="button"
        aria-pressed={!custom}
        className="kk-btn-reset"
        style={custom ? PILL : PILL_ON}
        onClick={() => setParams({})}
      >
        {t("insights.range.6m")}
      </button>
      <button
        type="button"
        aria-pressed={custom}
        className="kk-btn-reset"
        style={custom ? PILL_ON : PILL}
        onClick={() => setParams(paramsFor("custom", span))}
      >
        {t("insights.range.custom")}
      </button>
      {custom ? (
        <>
          <label style={DATE_LABEL}>
            {t("insights.range.from")}
            <input
              type="date"
              max={span.to}
              value={span.from}
              style={CONTROL}
              onChange={(e) => e.target.value && setDays({ from: e.target.value, to: span.to })}
            />
          </label>
          <label style={DATE_LABEL}>
            {t("insights.range.to")}
            <input
              type="date"
              min={span.from}
              max={today}
              value={span.to}
              style={CONTROL}
              onChange={(e) => e.target.value && setDays({ from: span.from, to: e.target.value })}
            />
          </label>
        </>
      ) : null}
    </div>
  );
}
