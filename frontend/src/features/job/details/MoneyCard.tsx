import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import type { JobMoney } from "./jobMoney.ts";
import type { T } from "./types.ts";

/** What has been received of the bill. Billed, cost and profit are the tiles above and My cost: not repeated here. */
export function MoneyCard({ m }: { m: JobMoney }) {
  const t = useT() as T;
  return (
    <section className="jd-card" data-part="money-card" aria-label={t("jd.money")}>
      <div className="jd-row" style={{ alignItems: "baseline" }}>
        <h2>{t("jd.received")}</h2>
        <div className="jd-sp" />
        <span className="jd-num">{money(m.paid)}</span>
        <span className="jd-mut">{t("jd.of", { amount: money(m.total) })}</span>
      </div>
      <div className={`jd-bar${m.left > 0 ? " w" : ""}`} style={{ marginTop: 8 }}>
        <i style={{ width: `${m.total > 0 ? (m.paid / m.total) * 100 : 0}%` }} />
      </div>
      {m.left > 0 ? (
        <div className="jd-mut" style={{ fontSize: 13, marginTop: 6 }}>
          {t("jd.leftToPay", { amount: money(m.left) })}
        </div>
      ) : null}
    </section>
  );
}
