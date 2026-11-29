// The tasks of a job with what each was charged and what it cost: Task | Charged | Cost, then a Total row. The Charged
// column is drawn only when a task has a price of its own. Nothing is drawn for a technician (the API sends no rows).
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const TOTAL_CELL = { fontWeight: "600", background: "var(--surface-subtle)" };
const dash = (value) => (value === null ? "–" : money(value));

/** BreakdownTable({ model }): `model` is breakdownModel(detail); `total` is the job's bill, for the Total row. */
export default function BreakdownTable({ model, total = null }) {
  const t = useT();
  if (!model.show) return null;
  return (
    <WTableFrame data-part="breakdown">
      <WTable minWidth={420} label={t("bd.cost")}>
        <WTHead>
          <WTh>{t("bd.task")}</WTh>
          {model.hasCharged ? <WTh align="right">{t("bd.charged")}</WTh> : null}
          <WTh align="right">{t("bd.cost")}</WTh>
        </WTHead>
        <tbody>
          {model.rows.map((row) => (
            <tr key={row.task} data-row="task">
              <WTd>{row.task}</WTd>
              {model.hasCharged ? <WTd align="right">{dash(row.charged)}</WTd> : null}
              <WTd align="right">{dash(row.cost)}</WTd>
            </tr>
          ))}
          <tr data-row="total">
            <td style={{ ...TOTAL_CELL, padding: "6px 16px" }}>{t("bd.total")}</td>
            {model.hasCharged ? (
              <td style={{ ...TOTAL_CELL, padding: "6px 16px", textAlign: "right" }}>
                {money(total ?? model.charged)}
              </td>
            ) : null}
            <td style={{ ...TOTAL_CELL, padding: "6px 16px", textAlign: "right" }}>
              {money(model.cost)}
            </td>
          </tr>
        </tbody>
      </WTable>
    </WTableFrame>
  );
}
