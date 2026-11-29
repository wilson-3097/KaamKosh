// The Insights filter: last six months (default), a month, or any days between two dates.
import { useSearchParams } from "react-router-dom";
import { useLang, useT } from "@/i18n/index.jsx";
import { istDay, monthYearLong } from "@/lib/format.js";
import { paramsFor, spanOf } from "./range.js";
import { monthKeys } from "./web/hisaabParts.jsx";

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

/** Reads and writes the range in the address. `span` is what spanOf gives. */
export default function RangeFilter() {
  const t = useT();
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const today = istDay();
  const span = spanOf(params, today);
  const value = span.kind === "month" ? span.month : span.kind;
  const months = monthKeys(today.slice(0, 7), `${today.slice(0, 4)}-01`).concat(
    monthKeys(`${Number(today.slice(0, 4)) - 1}-12`, `${Number(today.slice(0, 4)) - 1}-01`),
  );
  const choose = (choice) => setParams(paramsFor(choice, span));
  const setDays = (next) => setParams({ from: next.from, to: next.to });

  return (
    <div style={BOX}>
      <select
        aria-label={t("insights.range")}
        value={value}
        onChange={(e) => choose(e.target.value)}
        style={CONTROL}
      >
        <option value="6m">{t("insights.range.6m")}</option>
        {months.map((key) => (
          <option key={key} value={key}>
            {monthYearLong(lang, `${key}-01`)}
          </option>
        ))}
        <option value="custom">{t("insights.range.custom")}</option>
      </select>
      {span.kind === "custom" ? (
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
