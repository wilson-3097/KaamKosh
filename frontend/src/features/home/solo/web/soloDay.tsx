// The solo worker's three cards of the web Home (layout A): "Your day", "To collect", "Needs you".
import { Link } from "react-router-dom";
import type { DayFeedItem, HomeDay, JobSummary } from "@/api/types.js";
import { useJobs } from "@/data/queries.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { initial, jobsCount, money } from "@/lib/format.js";
import { Count } from "../../Count.tsx";
import type { SoloHome } from "../soloShared.tsx";
import { Ic } from "./Ic.tsx";
import {
  daysTo,
  FeedRow,
  Item,
  NowRow,
  RemindButton,
  Spark,
  type T,
  useDays,
  useWho,
} from "./Timeline.tsx";

const MAX_DONE = 4;
const MAX_TOMORROW = 2;
const LATE_DAYS = 14;
const TONES = ["b", "c", "a"];
type Owed = HomeDay["owed"][number];

/** The pieces of "Your day": what happened, the oldest dues, tonight's bills, the visits due, the next dues to chase. */
export function soloDayPlan(day: HomeDay) {
  return {
    done: day.feed.slice(-MAX_DONE),
    now: day.owed[0] ?? null,
    bills: day.no_bill.slice(0, 2),
    visits: day.upcoming.slice(0, MAX_TOMORROW),
    chase: day.owed[1] ?? null,
  };
}

export function SoloDayCard({
  day,
  now,
  onRemind,
  date,
}: {
  day: HomeDay;
  now: Date;
  onRemind: (id: number) => void;
  date: string;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const who = useWho();
  const days = useDays();
  const { done, now: owes, bills, visits, chase } = soloDayPlan(day);
  const todo = (owes ? 1 : 0) + (bills.length ? 1 : 0) + visits.length + (chase ? 1 : 0);
  const names = bills.map(who);
  const feedText = (f: DayFeedItem) => (f.text ? pickLine(lang, f.text) : "");
  const visitTm = (j: JobSummary) => {
    const d = j.due ? daysTo(j.due, now) : 1;
    const key = d <= 0 ? "w.home.day.today" : "w.home.day.tomorrow";
    return j.visit_time ? t(`${key}At`, { time: j.visit_time }) : t(key);
  };
  return (
    <section
      className="sh-card sh-in"
      style={{ "--i": 2, display: "flex", flexDirection: "column" } as never}
    >
      <div className="sh-sec">
        <h2>
          {t("w.home.day.title")}
          {todo ? <span className="sh-n">{t("w.home.day.todo", { n: todo })}</span> : null}
        </h2>
        <span className="sh-hint">{date}</span>
      </div>
      {todo === 0 && done.length === 0 ? (
        <p className="sh-empty-line">{t("w.home.day.empty")}</p>
      ) : (
        <div className="sh-tl">
          {done.map((f, k) => (
            <FeedRow key={f.key} item={f} i={k + 3} who={who(f)} text={feedText(f)} money={money} />
          ))}
          {owes ? (
            <NowRow
              i={5}
              to={`/jobs/${owes.job_id}`}
              title={t("w.home.ev.owes", { who: who(owes), amount: money(owes.total) })}
              sub={t("w.home.ev.owesSub", { age: days(owes.oldest_days) })}
              action={
                <RemindButton jobId={owes.job_id} who={who(owes)} onRemind={onRemind} primary />
              }
            />
          ) : null}
          {bills.length ? (
            <Item
              i={6}
              dot="plain"
              to={`/jobs/${bills[0].id}`}
              tm={t("w.home.day.tonight")}
              title={t("w.home.ev.bills", {
                who: names.length === 2 ? t("w.home.and", { a: names[0], b: names[1] }) : names[0],
              })}
              sub={
                bills[1]
                  ? t("w.home.ev.billsSub.two", { a: bills[0].number, b: bills[1].number })
                  : t("w.home.ev.billsSub.one", { a: bills[0].number })
              }
            />
          ) : null}
          {visits.map((j, k) => (
            <Item
              key={j.id}
              i={7 + k}
              dot="plain"
              to={`/jobs/${j.id}`}
              tm={visitTm(j)}
              title={t("w.home.ev.visit", { who: who(j) })}
              sub={t("w.home.ev.visitSub", { n: j.number })}
            />
          ))}
          {chase ? (
            <Item
              i={9}
              dot="plain"
              to={`/jobs/${chase.job_id}`}
              tm={t("w.home.day.tomorrow")}
              title={t("w.home.ev.remind", { who: who(chase), amount: money(chase.total) })}
              sub={`${jobsCount(lang, chase.jobs)}, ${days(chase.oldest_days)}`}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

/** "To collect": the owed total (the server's number), the month's earnings and the daily line. */
export function SoloCollectCard({
  home,
  owed,
  daily,
}: {
  home: SoloHome;
  owed: Owed[];
  daily: number[];
}) {
  const t = useT() as T;
  const who = useWho();
  const { lang } = useLang();
  const { total, count, month } = home;
  const earned = month?.earned;
  const pct =
    earned && earned.last_month > 0
      ? Math.round(((earned.value - earned.last_month) * 100) / earned.last_month)
      : null;
  const oldest = owed[0];
  return (
    <Link
      to="/insights"
      className="sh-card green go sh-in sh-collect"
      style={{ "--i": 3 } as never}
    >
      <div>
        <div className="sh-lbl">
          <Ic n="rupee" s={14} w={2.25} />
          {t("w.home.collect.label")}
        </div>
        <div className="sh-big">
          <Count value={total ?? 0} id="home:solo-owed" format={money} />
        </div>
        <div style={{ fontSize: 13, color: "#d4f3e6", marginTop: 10 }}>
          {count === 0
            ? t("r3.jobs.nothingOwed")
            : oldest && who(oldest)
              ? t("w.home.collect.sub", { jobs: jobsCount(lang, count), who: who(oldest) })
              : jobsCount(lang, count)}
        </div>
        {earned ? (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 12, color: "#d4f3e6" }}>{t("w.home.collect.month")}</div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: "-0.04em",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {money(earned.value)}{" "}
              {pct !== null ? (
                <span className="sh-tag v">{`${pct > 0 ? "+" : ""}${pct}%`}</span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      <div className="sh-spark">
        <Spark vals={daily} label={t("w.home.collect.chart")} />
      </div>
    </Link>
  );
}

/** "Needs you": who owes, oldest first, each with Remind. */
export function SoloNeedsCard({
  owed,
  onRemind,
}: {
  owed: Owed[];
  onRemind: (id: number) => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const who = useWho();
  const days = useDays();
  const jobs = (useJobs().data?.jobs ?? []) as JobSummary[];
  return (
    <section className="sh-card sh-needs sh-in" style={{ "--i": 4 } as never}>
      <div className="sh-sec">
        <h2>
          {t("w.home.needs.title")}
          {owed.length ? <span className="sh-n">{owed.length}</span> : null}
        </h2>
      </div>
      {owed.length === 0 ? (
        <p className="sh-empty-line">{t("w.home.needs.empty")}</p>
      ) : (
        <div className="sh-rows">
          {owed.slice(0, 4).map((o, k) => {
            const late = o.oldest_days >= LATE_DAYS;
            const work = o.jobs === 1 ? jobs.find((j) => j.id === o.job_id)?.work : null;
            return (
              <div key={o.job_id} className="sh-row sh-in" style={{ "--i": k + 2 } as never}>
                <Link
                  to={`/jobs/${o.job_id}`}
                  style={{ display: "contents", color: "inherit", textDecoration: "none" }}
                >
                  <span className={`sh-av ${late ? "d" : TONES[k % TONES.length]}`}>
                    {initial(who(o))}
                  </span>
                  <div className="t">
                    <b>
                      {who(o)}
                      {late ? (
                        <>
                          {" "}
                          <span className="sh-tag late">
                            <Ic n="clock" s={12} w={2.25} />
                            {days(o.oldest_days)}
                          </span>
                        </>
                      ) : null}
                    </b>
                    <span>
                      {work ? pickLine(lang, work) : jobsCount(lang, o.jobs)} ·{" "}
                      {days(o.oldest_days)}
                    </span>
                  </div>
                  <div className="sh-amt">{money(o.total)}</div>
                </Link>
                <RemindButton jobId={o.job_id} who={who(o)} onRemind={onRemind} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
