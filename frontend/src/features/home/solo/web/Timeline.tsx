// Shared by the solo, manager and technician web Homes: timeline rows, the "now" block, the Remind button,
// the sparkline and the name/age/clock helpers. Nothing here is role specific.
import { type ReactNode, useId } from "react";
import { Link } from "react-router-dom";
import { pickField, useLang, useT } from "@/i18n/index.jsx";
import { dayDiff, timeLabel } from "@/lib/format.js";
import { Ic } from "./Ic.tsx";

export type T = (key: string, vars?: Record<string, unknown>) => string;
const IST_MS = 5.5 * 3600 * 1000;

/** The customer's name in the language on screen, from any row with `customer` and `customer_hi`. */
export function useWho() {
  const { lang } = useLang();
  return (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "customer") as string) || "";
}
/** "21 days" from a whole number of days. */
export function useDays() {
  const t = useT() as T;
  return (n: number) => t(n === 1 ? "w.home.age.one" : "w.home.age.many", { n });
}
/** "4:10 pm" (in the language's own words) from an ISO time. */
export function useClock() {
  const t = useT() as T;
  return (iso: string) => {
    const pm = new Date(Date.parse(iso) + IST_MS).getUTCHours() >= 12;
    return t(pm ? "w.home.time.pm" : "w.home.time.am", { t: timeLabel(iso as never) });
  };
}
/** Whole days from `due` ("YYYY-MM-DD") to `now`: 0 today, 1 tomorrow. */
export const daysTo = (due: string, now: Date) => dayDiff(due as never, now);

export function RemindButton({
  jobId,
  who,
  onRemind,
  primary,
}: {
  jobId: number;
  who: string;
  onRemind: (id: number) => void;
  primary?: boolean;
}) {
  const t = useT() as T;
  return (
    <button
      type="button"
      className={`sh-btn ${primary ? "p" : "s"}`}
      aria-label={t("w.home.remindAria", { who })}
      onClick={() => onRemind(jobId)}
    >
      <Ic n="bell" s={15} w={2.25} />
      {t("w.home.remind")}
    </button>
  );
}

/** One row of a timeline. `dot`: a drawn tick (done), the live bolt (now) or an empty ring (still to do). */
export function Item({
  i,
  to,
  tm,
  tmTone,
  title,
  sub,
  done,
  dot,
}: {
  i: number;
  to?: string;
  tm: string;
  tmTone?: boolean;
  title: string;
  sub?: string;
  done?: boolean;
  dot: "ok" | "now" | "plain";
}) {
  const body = (
    <>
      <span className={`sh-dot ${dot}`}>
        {dot === "ok" ? (
          <Ic n="check" s={12} w={3} />
        ) : dot === "now" ? (
          <Ic n="bolt" s={12} w={2.5} />
        ) : null}
      </span>
      <small className={`sh-tm${tmTone ? " g" : ""}`}>{tm}</small>
      <div>
        <b>{title}</b>
        {sub ? <div className="sh-sb">{sub}</div> : null}
      </div>
    </>
  );
  const cls = `sh-it sh-in${done ? " done" : ""}`;
  const style = { "--i": i } as never;
  return to ? (
    <Link to={to} className={cls} style={style}>
      {body}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {body}
    </div>
  );
}

/** The "Now" row: a green block with the line, its sub line and one action. */
export function NowRow({
  i,
  to,
  title,
  sub,
  action,
}: {
  i: number;
  to: string;
  title: string;
  sub: string;
  action: ReactNode;
}) {
  const t = useT() as T;
  return (
    <div className="sh-it sh-in" style={{ "--i": i } as never}>
      <span className="sh-dot now">
        <Ic n="bolt" s={12} w={2.5} />
      </span>
      <small className="sh-tm g">{t("w.home.day.now")}</small>
      <div className="sh-nowblk">
        <Link to={to} style={{ color: "inherit", textDecoration: "none" }}>
          <b>{title}</b>
          <div className="sh-sb">{sub}</div>
        </Link>
        {action}
      </div>
    </div>
  );
}

type Feed = {
  key: string;
  kind: string;
  at: string;
  job_id: number;
  number: number;
  text: { hi: string; en: string } | null;
  amount: number | null;
};

/** A done row from the API's day feed (`HomeDay.feed`). */
export function FeedRow({
  item,
  i,
  who,
  text,
  money,
}: {
  item: Feed;
  i: number;
  who: string;
  text: string;
  money: (n: number) => string;
}) {
  const t = useT() as T;
  const clock = useClock();
  const amount = money(item.amount ?? 0);
  const title =
    item.kind === "payment"
      ? t("w.home.ev.payment", { who, amount })
      : t(`w.home.ev.${item.kind}`, { n: item.number, amount });
  const sub =
    item.kind === "payment"
      ? t("w.home.ev.visitSub", { n: item.number })
      : [who, text].filter(Boolean).join(", ");
  return (
    <Item
      i={i}
      dot="ok"
      done
      to={`/jobs/${item.job_id}`}
      tm={clock(item.at)}
      title={title}
      sub={sub}
    />
  );
}

/** The design's smooth line over daily figures, drawn once. */
export function Spark({ vals, label }: { vals: number[]; label: string }) {
  const id = useId();
  const [w, h, pad] = [260, 150, 6];
  const max = Math.max(...vals, 1);
  const step = (w - pad * 2) / (vals.length - 1);
  const pts = vals.map((v, k) => [pad + k * step, h - pad - (v / max) * (h - pad * 2)]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let k = 1; k < pts.length; k++) {
    const [a, b] = [pts[k - 1], pts[k]];
    const mid = (a[0] + b[0]) / 2;
    d += ` C${mid} ${a[1]} ${mid} ${b[1]} ${b[0]} ${b[1]}`;
  }
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${d} L${last[0]} ${h} L${pts[0][0]} ${h}z`}
        fill={`url(#${id})`}
        className="sh-fade"
      />
      <path
        d={d}
        pathLength={1}
        className="sh-draw"
        fill="none"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx={last[0]} cy={last[1]} r="5" fill="#fff" className="sh-fade" />
    </svg>
  );
}
