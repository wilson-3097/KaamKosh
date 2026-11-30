// The bill of a job, always drawn: Task | Charged | Cost with a Total row, then the Profit (green) or Loss (red) line
// with the Cost and Charged it comes from. Rows come from billTable (the API's breakdown, else the items, else the work).
import { HelpBulb } from "@/components/ts/HelpTip.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { money } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";

const TOTAL_CELL = { fontWeight: "600", background: "var(--surface-subtle)", padding: "6px 16px" };
const dash = (value) => (value === null ? "–" : money(value));
const TILE = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "6px 16px",
  padding: "12px 16px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
};
const MUTED = { fontSize: "13px", color: "var(--ink-muted)" };

/** BreakdownTable({ detail }): `detail` is the JobDetail. */
export default function BreakdownTable({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const model = billTable(detail, pickLine(lang, detail?.job?.work));
  // nothing said at all: the line still shows, as ₹0
  const profit = model.profit ?? 0;
  const loss = isLoss(profit);
  return (
    <>
      <WTableFrame data-part="breakdown">
        <WTable minWidth={420} label={t("bd.cost")}>
          <WTHead>
            <WTh>{t("bd.task")}</WTh>
            <WTh align="right">{t("bd.charged")}</WTh>
            <WTh align="right">{t("bd.cost")}</WTh>
          </WTHead>
          <tbody>
            {model.rows.map((row, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are static text, task names may repeat
              <tr key={i} data-row="task">
                <WTd>{row.task}</WTd>
                <WTd align="right">{dash(row.charged)}</WTd>
                <WTd align="right">{dash(row.cost)}</WTd>
              </tr>
            ))}
            <tr data-row="total">
              <td style={TOTAL_CELL}>{t("bd.total")}</td>
              <td style={{ ...TOTAL_CELL, textAlign: "right" }}>{dash(model.charged)}</td>
              <td style={{ ...TOTAL_CELL, textAlign: "right" }}>{dash(model.cost)}</td>
            </tr>
          </tbody>
        </WTable>
      </WTableFrame>
      <div data-part="profit" style={TILE}>
        <span
          style={{
            fontSize: "18px",
            fontWeight: "700",
            color: loss ? LOSS_COLOR : "#15803d",
          }}
        >
          {`${t(profitKey(profit, "job.profit", "job.loss"))} ${profitMoney(profit)}`}
        </span>
        <HelpBulb text={t(model.cost === null ? "help.profit.nocost" : "help.profit")} />
        <span style={MUTED}>{`${t("bd.cost")} ${dash(model.cost)}`}</span>
        <span style={MUTED}>{`${t("bd.charged")} ${dash(model.charged)}`}</span>
        {model.cost === null ? <span style={MUTED}>{t("bw.noCost")}</span> : null}
      </div>
    </>
  );
}
