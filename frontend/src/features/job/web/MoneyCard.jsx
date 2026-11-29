// The Money card of the team's web job page (en-web-raju-job141): the estimate (never added), what
// was charged (the old amount struck when corrected), the payment and the total.
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { moneyRows } from "@/data/derive.js";
import { KeyValueRow } from "@/features/job/web/jobParts.jsx";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const MUTED = { color: "var(--ink-muted)", fontWeight: "400" };
const STRUCK = { textDecoration: "line-through", color: "var(--ink-subtle)" };
const TOTAL = { fontSize: "18px", fontWeight: "600" };

/** MoneyCard({ detail }): `detail` is the JobDetail of the page. */
export default function MoneyCard({ detail }) {
  const t = useT();
  const rows = moneyRows(detail);
  return (
    <WCard pad="20px" gap="4px">
      <WCardHead title={t("w.job.money")} />
      {rows.map((row) => {
        if (row.id === "estimate") {
          return (
            <KeyValueRow key={row.id} label={t("reply.fact.estimate")}>
              {`${money(row.amount)} `}
              <span style={MUTED}>{t("reply.notAdded.web")}</span>
            </KeyValueRow>
          );
        }
        if (row.id === "charged") {
          return (
            <KeyValueRow key={row.id} label={t("w.job.charged")}>
              {row.old !== null ? (
                <>
                  <span style={STRUCK}>{money(row.old)}</span>
                  {` ${money(row.amount)}`}
                </>
              ) : (
                money(row.amount)
              )}
            </KeyValueRow>
          );
        }
        if (row.id === "payment") {
          const word = t(
            row.state === "received" ? "reply.payWord.received" : "reply.payWord.pending",
          );
          return (
            <KeyValueRow key={row.id} label={t("reply.fact.payment")}>
              {`${money(row.amount)} ${word}`}
            </KeyValueRow>
          );
        }
        return (
          <KeyValueRow key={row.id} label={t("w.job.total")}>
            <span style={TOTAL}>{money(row.amount)}</span>
          </KeyValueRow>
        );
      })}
    </WCard>
  );
}
