// The "Earlier visits · {vehicle}" card of the job cards page (en-web-salim-history): the earlier
// jobs of the vehicle a history answer is about, shown only while that answer is open.
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useT } from "@/i18n/index.jsx";

/**
 * EarlierVisitsCard({ vehicle, visits })
 * visits: the `visits` of the reply look: [{ key, date, work, amount }], ready-made text.
 */
export default function EarlierVisitsCard({ vehicle, visits }) {
  const t = useT();
  return (
    <WCard pad="16px" gap="14px">
      <WCardHead title={t("w.shop.earlier", { vehicle })} />
      <WTableFrame>
        <WTable minWidth={300} label={t("w.shop.earlier", { vehicle })}>
          <WTHead>
            <WTh>{t("w.shop.earlier.date")}</WTh>
            <WTh>{t("w.shop.earlier.work")}</WTh>
            <WTh align="right">{t("w.shop.earlier.total")}</WTh>
          </WTHead>
          <tbody>
            {visits.map((visit) => (
              <tr key={visit.key}>
                <WTd>
                  <span style={{ whiteSpace: "nowrap" }}>{visit.date}</span>
                </WTd>
                <WTd>{visit.work}</WTd>
                <WTd align="right">
                  <span style={{ whiteSpace: "nowrap" }}>{visit.amount}</span>
                </WTd>
              </tr>
            ))}
          </tbody>
        </WTable>
      </WTableFrame>
    </WCard>
  );
}
