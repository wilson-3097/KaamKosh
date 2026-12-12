import { useMutation } from "@tanstack/react-query";
import { type ComponentType, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/api/index.js";
import type { DayFeedItem, HomeDay, JobSummary, ManagerSummary } from "@/api/types.js";
import { Skeleton } from "@/components/ts/r3/index.ts";
import { useHomeDay, useJobs, useSummary } from "@/data/queries.js";
import BillDialogJsx from "@/features/bill/web/BillDialog.jsx";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { failedWords, LoadFailed } from "@/features/home/web/homeParts.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { initial, money, monthLabel, weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { Count } from "../Count.tsx";
import { CommandBar } from "../solo/web/CommandBar.tsx";
import { RIc, Row, type T, Tag, useVisitClock, useWitty } from "./roleParts.tsx";

const BillDialog = BillDialogJsx as ComponentType<{
  open: boolean;
  onClose: () => void;
  jobId: number | null;
  kind: "bill" | "remind";
}>;

// What a manager might say (the speech parser reads Hinglish, so the same in every language).
const SAY = [
  "Deepak ko Rathod ji ki Ecosport do",
  "Kohli ji ke brake pad ka kharcha manzoor",
  "Sab theek hai",
  "Bose ji ka bill 1800",
  "Aaj team ka hisaab batao",
];
const REASONS = ["customer_refused", "wrong_amount", "not_needed"] as const;
const TONES = ["a", "c", "b"];
const MAX_FEED = 7;
const MAX_NEXT = 3;

type CostRequest = {
  update_id: number;
  job: JobSummary;
  author: string;
  author_hi: string;
  at: string;
  amount: number | null;
  text: { hi: string; en: string } | null;
};
type Summary = ManagerSummary & {
  cost_requests?: CostRequest[];
  today?: { completed_today: number };
};
type Say = { startListening: () => void; present: (response: unknown) => void };

/** /home of a manager on a wide screen: layout A, the technicians' lanes, the shop's day and the money (web-home-A-roles). */
export default function ManagerWebHome() {
  const t = useT() as T;
  const { lang } = useLang();
  const { me } = useSession() as { me: { user?: Record<string, unknown> } | null };
  const go = useNavigate();
  const voice = useVoice() as Say;
  const summaryQ = useSummary();
  const dayQ = useHomeDay();
  const unownedQ = useJobs({ assignee: "none", tab: "open" });
  const witty = useWitty();
  const clock = useVisitClock();
  const [remindFor, setRemindFor] = useState<number | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const summary = summaryQ.data as Summary | undefined;
  const day = dayQ.data as HomeDay | undefined;
  const unowned = ((unownedQ.data?.jobs ?? []) as JobSummary[]).filter((j) => !j.assignee);
  const now = new Date();
  const name = me?.user ? (pickField(lang, me.user, "name") as string) : "";

  const decide = useMutation({
    mutationFn: ({
      id,
      decision,
      reason,
    }: {
      id: number;
      decision: "yes" | "no";
      reason?: string;
    }) => api.decide(id, { decision, reason }),
    onSuccess: (response: unknown) => voice.present(response),
  });
  const confirm = useMutation({
    mutationFn: () => api.confirmAll(),
    onSuccess: (response: unknown) => voice.present(response),
  });

  if (summaryQ.isError && !summary) {
    return (
      <WebShell>
        <div className="sh">
          <LoadFailed
            error={summaryQ.error}
            onRetry={() => summaryQ.refetch()}
            busy={summaryQ.isFetching}
          />
        </div>
      </WebShell>
    );
  }
  if (!summary || !day) {
    return (
      <WebShell>
        <div className="sh" role="status" aria-busy="true">
          <Skeleton height={360} radius={20} />
        </div>
      </WebShell>
    );
  }

  const waiting = new Set(summary.to_confirm.map((j) => j.id));
  const noBill = new Set(day.no_bill.map((j) => j.id));
  const requests = new Map((summary.cost_requests ?? []).map((r) => [`u${r.update_id}`, r]));
  const seen = new Set(day.feed.map((f) => f.key));
  const extra = [...requests.entries()].filter(([key]) => !seen.has(key));
  const need =
    (summary.cost_requests?.length ?? 0) +
    summary.to_confirm.length +
    unowned.length +
    day.no_bill.length;
  const techs = summary.by_technician;

  const who = (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "customer") as string) || "";
  const veh = (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "vehicle") as string) || "";
  const by = (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "by") as string) || t("rh.someone");
  const jobTag = (id: number) =>
    waiting.has(id) ? (
      <Tag tone="w">{t("rh.tag.waitOk")}</Tag>
    ) : noBill.has(id) ? (
      <Tag tone="w">{t("rh.tag.noBill")}</Tag>
    ) : (
      <Tag tone="v" icon="check">
        {t("rh.tag.confirmed")}
      </Tag>
    );
  const answers = (r: CostRequest) => {
    const busy = decide.isPending;
    return (
      <>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="sh-btn s"
            disabled={busy}
            aria-expanded={menuFor === r.update_id}
            onClick={() => setMenuFor(menuFor === r.update_id ? null : r.update_id)}
          >
            {t("rh.act.no")}
          </button>
          <button
            type="button"
            className="sh-btn p"
            disabled={busy}
            onClick={() => decide.mutate({ id: r.update_id, decision: "yes" })}
          >
            <RIc n="check" s={15} w={2.5} />
            {t("rh.act.approve")}
          </button>
        </div>
        {menuFor === r.update_id ? (
          <div className="rh-rsn">
            {REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                className="sh-btn s"
                disabled={busy}
                onClick={() => {
                  setMenuFor(null);
                  decide.mutate({ id: r.update_id, decision: "no", reason });
                }}
              >
                {t(`reason.${reason}`)}
              </button>
            ))}
          </div>
        ) : null}
      </>
    );
  };
  const requestRow = (r: CostRequest, i: number) => (
    <Row
      key={`u${r.update_id}`}
      i={i}
      k="now"
      tm={t("rh.tm.now")}
      title={t("rh.ev.request", { by: pickField(lang, r, "author"), amount: money(r.amount ?? 0) })}
      sub={`${[who(r.job), veh(r.job), pickLine(lang, r.text)].filter(Boolean).join(", ")} · ${t("rh.ev.requestSub", { n: r.job.number })}`}
      to={`/jobs/${r.job.id}`}
      act={answers(r)}
      wrap={menuFor === r.update_id}
    />
  );
  const feedRow = (f: DayFeedItem, i: number) => {
    const sub = [who(f), veh(f)].filter(Boolean).join(", ");
    const tm = `${clock(f.at)} · ${t("rh.t.sub.job", { n: f.number })}`;
    const to = `/jobs/${f.job_id}`;
    const pending = f.kind === "request" ? requests.get(f.key) : undefined;
    if (pending) return requestRow(pending, i);
    if (f.kind === "done") {
      return (
        <Row
          key={f.key}
          i={i}
          k="ok"
          tm={tm}
          title={t("rh.ev.done", { by: by(f), n: f.number })}
          sub={sub}
          tag={jobTag(f.job_id)}
          to={to}
          act={
            noBill.has(f.job_id) && !waiting.has(f.job_id) ? (
              <button type="button" className="sh-btn s" onClick={voice.startListening}>
                <RIc n="mic" s={14} w={2.25} />
                {t("rh.act.sayBill")}
              </button>
            ) : undefined
          }
        />
      );
    }
    const amount = money(f.amount ?? 0);
    const decision = f.kind === "request" || f.kind === "decision" ? f.decision : null;
    const title =
      f.kind === "decision" && decision && decision !== "pending"
        ? t(`rh.ev.${decision}`)
        : t(`rh.ev.${f.kind}`, { by: by(f), n: f.number, amount });
    const tag =
      decision === "approved" ? (
        <Tag tone="v" icon="check">
          {t("rh.tag.approved")}
        </Tag>
      ) : decision === "sent_back" ? (
        <Tag tone="late">{t("rh.tag.sentBack")}</Tag>
      ) : undefined;
    return (
      <Row
        key={f.key}
        i={i}
        k="ok"
        tm={tm}
        title={title}
        sub={[sub, pickLine(lang, f.text)].filter(Boolean).join(", ")}
        tag={tag}
        to={to}
      />
    );
  };

  const feed = day.feed.slice(-MAX_FEED);
  let n = 3;
  const rows = [
    ...feed.map((f) => feedRow(f, n++)),
    ...extra.map(([, r]) => requestRow(r, n++)),
    ...unowned.slice(0, 2).map((j) => (
      <Row
        key={`o${j.id}`}
        i={n++}
        k="open"
        tm={t("rh.tm.needsOwner")}
        title={[who(j), veh(j)].filter(Boolean).join(", ")}
        sub={t("rh.t.sub.job", { n: j.number })}
        tag={<Tag tone="late">{t("rh.tag.noOwner")}</Tag>}
        to={`/jobs/${j.id}`}
        act={
          <button type="button" className="sh-btn s" onClick={voice.startListening}>
            <RIc n="mic" s={14} w={2.25} />
            {t("rh.act.giveVoice")}
          </button>
        }
      />
    )),
    ...day.upcoming.slice(0, MAX_NEXT).map((j) => {
      const today = j.due === day.day;
      const key = j.visit_time
        ? today
          ? "rh.tm.todayAt"
          : "rh.tm.tomorrowAt"
        : today
          ? "rh.tm.today"
          : "rh.tm.tomorrow";
      return (
        <Row
          key={`v${j.id}`}
          i={n++}
          k="open"
          tm={t(key, { time: j.visit_time ? clock(j.visit_time) : "" })}
          title={t("rh.ev.visit", { who: who(j) })}
          sub={[t("rh.ev.visitSub", { n: j.number }), pickField(lang, j, "assignee")]
            .filter(Boolean)
            .join(" · ")}
          to={`/jobs/${j.id}`}
        />
      );
    }),
  ];

  const sub = [
    weekdayDate(lang, now),
    need === 0
      ? t("rh.sub.need.none")
      : t(need === 1 ? "rh.sub.need.one" : "rh.sub.need.many", { n: need }),
    unowned.length === 0
      ? t("rh.sub.owner.none")
      : t(unowned.length === 1 ? "rh.sub.owner.one" : "rh.sub.owner.many", { n: unowned.length }),
  ].join(" · ");

  const lane = (tech: (typeof techs)[number], i: number) => {
    const total = tech.done_today + tech.open;
    const idle = !tech.current_job;
    const tone = TONES[i % TONES.length];
    const label = pickField(lang, tech, "name") as string;
    const cur = tech.current_job;
    return (
      <div key={tech.id} className="sh-card rh-lane sh-in" style={{ "--i": i + 2 } as never}>
        <div className="rh-lane-top">
          <span className={`sh-av rh-lane-av ${tone}`}>{initial(label)}</span>
          <div className="nm">
            <Link to={`/jobs?assignee=${encodeURIComponent(tech.name)}`}>{label}</Link>{" "}
            {idle ? (
              <Tag tone="w" icon="clock">
                {t("rh.lane.idle")}
              </Tag>
            ) : (
              <Tag tone="v" icon="bolt">
                {t("rh.lane.onJob")}
              </Tag>
            )}
          </div>
          {unowned.length > 0 ? (
            <button
              type="button"
              className="rh-ib"
              aria-label={t("rh.lane.give", { who: label })}
              title={t("rh.lane.give", { who: label })}
              onClick={(e) =>
                witty.show(
                  e.currentTarget,
                  "plus",
                  t("rh.w.give.title", { who: label }),
                  [1, 2, 3, 4].map((k) => t(`rh.w.give.s${k}`, { who: label })),
                )
              }
            >
              <RIc n="plus" s={16} w={2.25} />
            </button>
          ) : null}
        </div>
        <div className={`ln${cur || tech.idle_since ? "" : " mute"}`}>
          {cur
            ? [who(cur), veh(cur)].filter(Boolean).join(", ")
            : tech.idle_since
              ? t("rh.lane.freeSince", { time: clock(tech.idle_since) })
              : t("rh.lane.noJob")}
        </div>
        <div>
          <div className="rh-segs" aria-hidden="true">
            {Array.from({ length: total }, (_, k) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: identical segments, never reordered
                key={k}
                style={{ "--i": k } as never}
                className={k < tech.done_today ? "d" : k === tech.done_today && !idle ? "c" : ""}
              />
            ))}
          </div>
          <div className="sh-sb" style={{ marginTop: 5 }}>
            {t("rh.lane.progress", { done: tech.done_today, total })}
          </div>
        </div>
      </div>
    );
  };

  const first = unowned[0];
  const owedTotal = day.owed.reduce((sum, o) => sum + o.total, 0);
  const oldest = day.owed[0];
  const share = summary.today?.completed_today
    ? Math.round(
        ((summary.today.completed_today - summary.to_confirm.length) * 100) /
          summary.today.completed_today,
      )
    : 100;
  const profit = summary.profit;

  return (
    <WebShell>
      <div className="sh">
        <div className="sh-head sh-in">
          <div>
            <h1 className="sh-h1">{t(greetKey(istHour()), { name })}</h1>
            <p className="sh-sub">{sub}</p>
          </div>
          <div className="sh-btns">
            <button type="button" className="sh-btn w" onClick={voice.startListening}>
              <RIc n="plus" s={15} w={2.25} />
              {t("w.home.newJob")}
            </button>
            <button type="button" className="sh-btn w" onClick={() => go("/jobs")}>
              <RIc n="file" s={15} w={2.25} />
              {t("rh.btn.jobCards")}
            </button>
          </div>
        </div>
        <CommandBar say={SAY} />
        <div className="rh-lanes">
          {techs.slice(0, 3).map(lane)}
          {first ? (
            <div className="sh-card rh-lane warn sh-in" style={{ "--i": 5 } as never}>
              <div className="rh-lane-top">
                <span className="sh-av d rh-lane-av">
                  <RIc n="user" s={16} w={2.25} />
                </span>
                <div className="nm">
                  {t("rh.lane.noOwner")}{" "}
                  <Tag tone="late">
                    {t(unowned.length === 1 ? "rh.lane.jobsTag.one" : "rh.lane.jobsTag.many", {
                      n: unowned.length,
                    })}
                  </Tag>
                </div>
              </div>
              <div className="ln">{[who(first), veh(first)].filter(Boolean).join(", ")}</div>
              <div className="rh-give">
                <span className="sb sh-sb">{t("rh.lane.giveTo")}</span>
                {techs.map((tech) => {
                  const label = pickField(lang, tech, "name") as string;
                  return (
                    <button
                      key={tech.id}
                      type="button"
                      title={t("rh.lane.give", { who: label })}
                      aria-label={t("rh.lane.give", { who: label })}
                      onClick={(e) =>
                        witty.show(
                          e.currentTarget,
                          "plus",
                          t("rh.w.give.title", { who: label }),
                          [1, 2, 3, 4].map((k) => t(`rh.w.give.s${k}`, { who: label })),
                        )
                      }
                    >
                      {initial(label)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="sh-card rh-lane free sh-in" style={{ "--i": 5 } as never}>
              <div className="rh-lane-top">
                <span
                  className="sh-av rh-lane-av"
                  style={{ background: "var(--g)", color: "#fff" }}
                >
                  <RIc n="check" s={16} w={3} />
                </span>
                <div className="nm">{t("rh.lane.owned")}</div>
              </div>
              <div className="sh-sb">{t("rh.lane.owned.sub")}</div>
            </div>
          )}
        </div>
        <div className="sh-grid">
          <section className="sh-card rh-card sh-in" style={{ "--i": 2 } as never}>
            <div className="sh-sec">
              <h2>
                {t("rh.day.title")}
                <span className="sh-n">
                  {need ? t("rh.day.todo", { n: need }) : t("rh.day.clear")}
                </span>
              </h2>
              {summary.to_confirm.length > 0 ? (
                <button
                  type="button"
                  className="sh-btn p"
                  disabled={confirm.isPending}
                  onClick={() => confirm.mutate()}
                >
                  <RIc n="check" s={15} w={2.5} />
                  {t(summary.to_confirm.length === 1 ? "rh.day.okAll.one" : "rh.day.okAll.many", {
                    n: summary.to_confirm.length,
                  })}
                </button>
              ) : null}
            </div>
            {confirm.isError || decide.isError ? (
              <div role="alert" className="rh-failed">
                {failedWords(t, confirm.error ?? decide.error)}
              </div>
            ) : null}
            {rows.length === 0 ? (
              <p className="sh-empty-line">{t("rh.day.empty")}</p>
            ) : (
              <div className="sh-tl rh-tl">{rows}</div>
            )}
            {day.no_bill.length > 0 ? (
              <Link to="/jobs?bill=none&status=completed" className="rh-more">
                {t("rh.day.noBill", { n: day.no_bill.length })}
                <RIc n="chev" s={14} w={2.5} />
              </Link>
            ) : null}
          </section>
          <div className="rh-stack">
            <section className="sh-card green rh-money sh-in" style={{ "--i": 3 } as never}>
              <div className="col">
                <Link to="/pending" className="sh-lbl rh-stretch">
                  <RIc n="rupee" s={14} w={2.25} />
                  {t("rh.collect.label")}
                </Link>
                <div className="sh-big">
                  <Count value={owedTotal} id="home:mgr-owed" format={money} />
                </div>
                <div style={{ fontSize: 13, color: "#d4f3e6", marginTop: 8 }}>
                  {oldest
                    ? t(day.owed.length === 1 ? "rh.collect.sub.one" : "rh.collect.sub.many", {
                        n: day.owed.length,
                        who: who(oldest),
                      })
                    : t("rh.collect.none")}
                </div>
                <div className="earned">
                  <div style={{ fontSize: 12, color: "#d4f3e6" }}>{t("rh.collect.earned")}</div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 800,
                      letterSpacing: "-0.04em",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {money(day.totals.money_in)}
                  </div>
                </div>
              </div>
              <div className="rh-owes">
                {day.owed.slice(0, 4).map((o) => (
                  <div key={o.job_id} className="rh-owe">
                    <span className="av">{initial(who(o))}</span>
                    <b>
                      {who(o)}
                      <small>
                        {o.oldest_days === 0
                          ? t("rh.age.today")
                          : t(o.oldest_days === 1 ? "rh.age.one" : "rh.age.many", {
                              n: o.oldest_days,
                            })}
                      </small>
                    </b>
                    <span className="amt">{money(o.total)}</span>
                    <button
                      type="button"
                      className="rh-ib sm"
                      aria-label={t("rh.collect.remind", { who: who(o) })}
                      onClick={() => setRemindFor(o.job_id)}
                    >
                      <RIc n="bell" s={15} w={2.25} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
            <div className="rh-tiles">
              <Link
                to="/jobs?tab=open"
                className="sh-card go rh-tile sh-in"
                style={{ "--i": 4 } as never}
              >
                <div className="sh-lbl">
                  <RIc n="file" s={15} w={2.25} />
                  {t("rh.tile.open")}
                </div>
                <div className="sh-big" style={{ fontSize: 44, marginTop: 10 }}>
                  <Count value={summary.counts.open} id="home:mgr-open" />
                </div>
                <div className="sub">
                  {unowned.length === 0
                    ? t("rh.tile.open.owned")
                    : t("rh.tile.open.unowned", { n: unowned.length })}
                </div>
                <div className="rh-avs">
                  {techs.slice(0, 4).map((tech, i) => {
                    const label = pickField(lang, tech, "name") as string;
                    return (
                      <span
                        key={tech.id}
                        className={`sh-av ${TONES[i % TONES.length]}`}
                        title={label}
                      >
                        {initial(label)}
                      </span>
                    );
                  })}
                </div>
              </Link>
              {profit ? (
                <Link
                  to="/hisaab"
                  className="sh-card go rh-tile sh-in"
                  style={{ "--i": 5 } as never}
                >
                  <div className="sh-lbl">
                    <RIc n="trend" s={15} w={2.25} />
                    {t("rh.tile.profit", {
                      month: monthLabel(lang, new Date(`${profit.month}-15T06:00:00Z`)),
                    })}
                  </div>
                  <div className="sh-big" style={{ fontSize: 34, marginTop: 12 }}>
                    <Count value={profit.amount} id="home:mgr-profit" format={money} />
                  </div>
                  <div className="sub">{t("rh.tile.profit.sub")}</div>
                  <div className="rh-lock">
                    <RIc n="lock" s={13} w={2.25} />
                    {t("rh.tile.lock")}
                  </div>
                </Link>
              ) : null}
              <Link
                to="/jobs?tab=completed_today"
                className="sh-card go rh-tile soft sh-in"
                style={{ "--i": 6 } as never}
              >
                <div className="sh-lbl">
                  <RIc n="check" s={15} w={2.5} />
                  {t("rh.tile.done")}
                </div>
                <div className="sh-big" style={{ fontSize: 44, marginTop: 10 }}>
                  <Count value={summary.today?.completed_today ?? 0} id="home:mgr-done" />
                </div>
                <div className="sub" style={{ color: "var(--gd)" }}>
                  {summary.to_confirm.length === 0
                    ? t("rh.tile.done.ok")
                    : t("rh.tile.done.wait", { n: summary.to_confirm.length })}
                </div>
                <div className="rh-bar" aria-hidden="true">
                  <i style={{ width: `${share}%` }} />
                </div>
              </Link>
            </div>
          </div>
        </div>
        <BillDialog
          open={remindFor !== null}
          onClose={() => setRemindFor(null)}
          jobId={remindFor}
          kind="remind"
        />
        {witty.node}
      </div>
    </WebShell>
  );
}
