// Insights: "Do this next", one row and one button per action from GET /api/community/actions.
import { Link } from "react-router-dom";
import { money } from "@/lib/format.js";
import type { Action } from "./types.ts";
import { useCommunityActions, useTx } from "./useCommunity.ts";
import "./community.css";

type Row = { title: string; sub?: string; label: string; to: string };

function rowOf(a: Action, t: ReturnType<typeof useTx>): Row | null {
  switch (a.id) {
    case "service_due":
      return {
        title: t("cm.next.service", { count: a.count ?? 0 }),
        label: t("cm.next.remind"),
        to: "/pending",
      };
    case "parts_over":
      return {
        title: t("cm.next.over", { amount: money(a.amount ?? 0) }),
        label: t("cm.next.seeRates"),
        to: "/community?s=rates&r=parts",
      };
    case "rate_under":
      return {
        title: t("cm.next.under", {
          item: a.item ?? "",
          amount: money(a.diff ?? Math.max(0, (a.low ?? 0) - (a.yours ?? 0))),
        }),
        sub: t("cm.next.underSub", {
          yours: money(a.yours ?? 0),
          low: money(a.low ?? 0),
          high: money(a.high ?? 0),
        }),
        label: t("cm.next.seeRates"),
        to: "/community?s=rates&r=labour",
      };
    case "share_work":
      return {
        title: t("cm.next.share", { count: a.count ?? 0, amount: a.amount ?? 0 }),
        label: t("cm.next.offer"),
        to: "/community?s=work",
      };
    default:
      return null;
  }
}

export default function ActionsCard() {
  const t = useTx();
  const { data } = useCommunityActions();
  const rows = (data ?? []).map((a) => rowOf(a, t)).filter((r): r is Row => r !== null);
  if (rows.length === 0) return null;
  return (
    <section className="kk-cm-card" data-hi aria-label={t("cm.next.title")}>
      <div className="kk-cm-hd">{t("cm.next.title")}</div>
      {rows.map((r) => (
        <div className="kk-cm-act" key={r.to + r.title}>
          <span>
            <b>{r.title}</b>
            {r.sub ? <span className="kk-cm-small">{r.sub}</span> : null}
          </span>
          <Link className="kk-cm-btn" data-quiet to={r.to}>
            {r.label}
          </Link>
        </div>
      ))}
    </section>
  );
}
