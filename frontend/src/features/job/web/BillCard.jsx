// The Bill card of the web job page (en-gap-web-job): the breakdown table with its Profit or Loss line (always drawn),
// then the Subtotal, Discount, Total, Advance and Balance due rows. A price is changed in the job's Amount field.
import { Tip } from "@/components/ts/HelpTip.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import BreakdownTable from "@/features/job/web/BreakdownTable.jsx";
import { billModel } from "@/features/job/web/billModel.js";
import { PAY_TIP } from "@/features/jobs/payTip.js";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const AMBER = "#b45309";
const TOTALS = { maxWidth: "360px", marginLeft: "auto", width: "100%" };
const TOTAL_ROW = {
  display: "flex",
  justifyContent: "space-between",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const MUTED = { color: "var(--ink-muted)" };
const BIG = { fontWeight: "600", fontSize: "18px" };

// How the payment of the job is badged: Part paid and Paid carry the wallet, as drawn.
const PAY_BADGE = {
  partial: { tone: "warning", icon: "wallet", key: "pay.partial" },
  paid: { tone: "success", icon: "wallet", key: "pay.paid" },
};

function Row({ label, value, style }) {
  return (
    <div style={{ ...TOTAL_ROW, ...style }}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/** BillCard({ detail }): `detail` is the JobDetail of the page. */
export default function BillCard({ detail }) {
  const t = useT();
  const model = billModel(detail);
  const badge = PAY_BADGE[model.state];
  return (
    <WCard data-part="bill">
      <WCardHead
        title={t("gap.pw.bill")}
        subtitle={t("bw.billSub")}
        action={
          badge ? (
            <Tip text={t(PAY_TIP[model.state])}>
              <WBadge tone={badge.tone} icon={badge.icon}>
                {t(badge.key)}
              </WBadge>
            </Tip>
          ) : null
        }
      />
      <BreakdownTable detail={detail} />
      {model.hasTotal ? (
        <div style={TOTALS}>
          {model.discount !== null ? (
            <>
              <Row label={t("gap.pw.subtotal")} value={money(model.subtotal)} style={MUTED} />
              <Row
                label={t("gap.pw.discount")}
                value={`− ${money(model.discount)}`}
                style={{ color: "var(--trend-up)" }}
              />
            </>
          ) : null}
          <Row label={t("w.job.total")} value={money(model.total)} style={BIG} />
          {model.advance > 0 ? (
            <Row label={t("gap.pw.advance")} value={`− ${money(model.advance)}`} style={MUTED} />
          ) : null}
          {model.received > 0 ? (
            <Row label={t("gap.pw.received")} value={`− ${money(model.received)}`} style={MUTED} />
          ) : null}
          <Row
            label={t("gap.pw.balanceDue")}
            value={money(model.due)}
            style={model.due > 0 ? { ...BIG, color: AMBER } : BIG}
          />
        </div>
      ) : null}
    </WCard>
  );
}
