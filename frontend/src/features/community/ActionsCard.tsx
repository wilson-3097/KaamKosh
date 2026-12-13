// Insights: "Do this next", one tile per action from GET /api/community/actions. The whole tile is the link: a figure,
// what it means, and where the tap goes. Tiles, not a list of rows with buttons, so it does not read as notifications.
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { money } from "@/lib/format.js";
import type { Action } from "./types.ts";
import { useCommunityActions, useTx } from "./useCommunity.ts";
import "./community.css";

type Row = {
  title: string;
  sub?: string;
  label: string;
  to: string;
  figure: string;
  icon: string;
  tone: "go" | "watch";
};

function rowOf(a: Action, t: ReturnType<typeof useTx>): Row | null {
  switch (a.id) {
    case "service_due":
      return {
        title: t("cm.next.service", { count: a.count ?? 0 }),
        label: t("cm.next.remind"),
        to: "/pending",
        figure: String(a.count ?? 0),
        icon: "bell",
        tone: "go",
      };
    case "parts_over":
      return {
        title: t("cm.next.over", { amount: money(a.amount ?? 0) }),
        label: t("cm.next.seeRates"),
        to: "/community?s=rates&r=parts",
        figure: money(a.amount ?? 0),
        icon: "package",
        tone: "watch",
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
        figure: money(a.diff ?? Math.max(0, (a.low ?? 0) - (a.yours ?? 0))),
        icon: "wrench",
        tone: "watch",
      };
    case "share_work":
      return {
        title: t("cm.next.share", { count: a.count ?? 0, amount: a.amount ?? 0 }),
        label: t("cm.next.offer"),
        to: "/community?s=work",
        figure: String(a.count ?? 0),
        icon: "users",
        tone: "go",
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
    <section className="kk-cm-next" aria-label={t("cm.next.title")}>
      <h2 className="kk-cm-next-hd">{t("cm.next.title")}</h2>
      <div className="kk-cm-tiles">
        {rows.map((r) => (
          <Link className="kk-cm-tile" data-tone={r.tone} to={r.to} key={r.to + r.title}>
            <span className="kk-cm-tile-top">
              <i className="kk-cm-tile-ic" aria-hidden="true">
                <Icon name={r.icon} size={18} strokeWidth={2} style={undefined} />
              </i>
              <b className="kk-cm-tile-fig">{r.figure}</b>
            </span>
            <span className="kk-cm-tile-txt">{r.title}</span>
            {r.sub ? <span className="kk-cm-small">{r.sub}</span> : null}
            <span className="kk-cm-tile-go">
              {r.label}
              <Icon name="chevron-right" size={16} strokeWidth={2.25} style={undefined} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
