// The Insights side card: what the lifetime figures say at a glance (margin, average bill, best
// and weakest month of the range chosen). Everything is worked out from the page's own data.
import { MCard } from "@/components/ts/m/MCard.jsx";
import { CardHead } from "@/components/ts/m/MTitles.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";
import { chartLabel } from "./hisaabParts.jsx";

const ROW = { display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "14px" };
const MUTED = { color: "var(--muted)" };
const STRIP = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: "8px 20px",
  maxWidth: "720px",
  marginTop: "20px",
  padding: "12px 0",
  borderTop: "1px solid var(--rule)",
  borderBottom: "1px solid var(--rule)",
};
const TILE = { display: "flex", flexDirection: "column", gap: "2px", fontSize: "14px" };

/** Props: `totals` (Hisaab.totals), `mobile` (the phone's card and heading), `strip` (web: one row of figures under the headline, no card). */
export default function GlanceCard({ totals, mobile = false, strip = false }) {
  const t = useT();
  const { lang } = useLang();
  const margin = totals.billed > 0 ? Math.round((totals.profit / totals.billed) * 100) : null;
  const average = totals.jobs > 0 ? Math.round(totals.billed / totals.jobs) : null;
  const byProfit = [...totals.months].sort((a, b) => b.profit - a.profit);
  const best = byProfit[0];
  const weak = byProfit.length > 1 ? byProfit[byProfit.length - 1] : null;
  const rows = [
    margin === null ? null : [t("w.hisaab.glance.margin"), `${margin}%`, margin < 0],
    average === null ? null : [t("w.hisaab.glance.avg"), money(average)],
    best
      ? [
          t("w.hisaab.glance.best", { month: chartLabel(lang, best.month) }),
          profitMoney(best.profit),
          isLoss(best.profit),
        ]
      : null,
    weak
      ? [
          t("w.hisaab.glance.weak", { month: chartLabel(lang, weak.month) }),
          profitMoney(weak.profit),
          isLoss(weak.profit),
        ]
      : null,
  ].filter(Boolean);
  if (rows.length === 0) return null;
  if (strip) {
    return (
      <section aria-label={t("w.hisaab.glance.title")} style={STRIP}>
        {rows.map(([label, value, loss]) => (
          <div key={label} style={TILE}>
            <span style={MUTED}>{label}</span>
            <b style={loss ? { color: LOSS_COLOR } : undefined}>{value}</b>
          </div>
        ))}
      </section>
    );
  }
  const Card = mobile ? MCard : WCard;
  const Head = mobile ? CardHead : WCardHead;
  return (
    <Card pad={mobile ? "20" : "20px"} gap={mobile ? "8" : "10px"}>
      <Head title={t("w.hisaab.glance.title")} />
      {rows.map(([label, value, loss]) => (
        <div key={label} style={ROW}>
          <span style={MUTED}>{label}</span>
          <b style={loss ? { color: LOSS_COLOR } : undefined}>{value}</b>
        </div>
      ))}
    </Card>
  );
}
