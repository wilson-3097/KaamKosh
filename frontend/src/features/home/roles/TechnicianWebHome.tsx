import { Link, useNavigate } from "react-router-dom";
import type { TechHome, TechHomeJob } from "@/api/types.js";
import { Skeleton } from "@/components/ts/r3/index.ts";
import { greetKey, istHour } from "@/features/home/gapShared.js";
import { LoadFailed } from "@/features/home/web/homeParts.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { initial, weekdayDate } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { Count } from "../Count.tsx";
import { CommandBar } from "../solo/web/CommandBar.tsx";
import {
  RIc,
  Row,
  type T,
  Tag,
  useMeHome,
  useMeRequests,
  useVisitClock,
  useWitty,
} from "./roleParts.tsx";

// What a technician might say (the speech parser reads Hinglish, so the same in every language). No money in them.
const SAY = [
  "Kohli ji ki XUV700 ke brake pad lagaye, do ghante",
  "Thomas ji ki Access, tyre ghisa hai, naya lagega",
  "Gupta ji ki i20 shuru ki",
  "Mera aaj ka kaam batao",
];
const TONES = ["a", "c", "b", "d"];
const REASONS = new Set(["customer_refused", "wrong_amount", "not_needed"]);
const MAX_ROWS = 7;
const MAX_REQUESTS = 4;
const IST_MS = 5.5 * 3600 * 1000;

type Voice = { startListening: () => void };
type Reqs = {
  requests: {
    update_id: number;
    job_id: number;
    customer: string | null;
    customer_hi: string | null;
    vehicle: string | null;
    vehicle_hi: string | null;
    text: { hi: string; en: string } | null;
    decision: "pending" | "approved" | "sent_back";
    reason: string | null;
  }[];
};
/** /home of a technician on a wide screen: layout A, the day's jobs, the next one and the requests sent (web-home-A-roles). */
export default function TechnicianWebHome() {
  const t = useT() as T;
  const { lang } = useLang();
  const { me } = useSession() as { me: { user?: Record<string, unknown> } | null };
  const go = useNavigate();
  const voice = useVoice() as Voice;
  const homeQ = useMeHome();
  const reqQ = useMeRequests();
  const witty = useWitty();
  const clock = useVisitClock();
  const home = homeQ.data as TechHome | undefined;
  const requests = ((reqQ.data as Reqs | undefined)?.requests ?? []).slice(0, MAX_REQUESTS);
  const now = new Date();
  const name = me?.user ? (pickField(lang, me.user, "name") as string) : "";

  if (homeQ.isError && !home) {
    return (
      <WebShell>
        <div className="sh">
          <LoadFailed error={homeQ.error} onRetry={() => homeQ.refetch()} busy={homeQ.isFetching} />
        </div>
      </WebShell>
    );
  }
  if (!home) {
    return (
      <WebShell>
        <div className="sh" role="status" aria-busy="true">
          <Skeleton height={360} radius={20} />
        </div>
      </WebShell>
    );
  }

  const who = (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "customer") as string) || "";
  const veh = (row: object) =>
    (pickField(lang, row as Record<string, unknown>, "vehicle") as string) || "";
  const label = (j: TechHomeJob) => [who(j), veh(j)].filter(Boolean).join(", ");
  const need = home.counts.needs_update;
  const next = home.next;
  const cur = home.current;
  const feature = next ?? cur;
  const sub = [
    weekdayDate(lang, now),
    need === 0
      ? t("rh.t.sub.done")
      : t(need === 1 ? "rh.t.sub.need.one" : "rh.t.sub.need.many", { n: need }),
    next?.visit_time ? t("rh.t.sub.next", { time: clock(next.visit_time) }) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const dayKey = (j: TechHomeJob) => {
    const today = !j.due || j.due <= home.day;
    return j.visit_time
      ? today
        ? "rh.tm.todayAt"
        : "rh.tm.tomorrowAt"
      : today
        ? "rh.tm.today"
        : "rh.tm.tomorrow";
  };
  const say = (key: string) => (
    <button type="button" className="sh-btn s" onClick={voice.startListening}>
      <RIc n="mic" s={14} w={2.25} />
      {t(key)}
    </button>
  );
  const jobRow = (j: TechHomeJob, i: number) => {
    const to = `/jobs/${j.job_id}`;
    const note = pickLine(lang, j.last_update?.text ?? j.complaint);
    if (j.completed_at) {
      return (
        <Row
          key={j.job_id}
          i={i}
          k="ok"
          tm={`${clock(j.completed_at)} · ${t("rh.t.sub.job", { n: j.number })}`}
          title={[label(j), note].filter(Boolean).join(", ")}
          tag={
            j.awaiting_ok ? (
              <Tag tone="w">{t("rh.t.tag.waitOk")}</Tag>
            ) : (
              <Tag tone="v" icon="check">
                {t("rh.t.tag.confirmed")}
              </Tag>
            )
          }
          to={to}
        />
      );
    }
    if (j.status === "in_progress") {
      return (
        <Row
          key={j.job_id}
          i={i}
          k="now"
          tm={
            j.started_at
              ? t("rh.t.tm.since", { time: clock(j.started_at) })
              : t("rh.t.tm.nowNoTime")
          }
          title={[label(j), pickLine(lang, j.complaint)].filter(Boolean).join(", ")}
          sub={
            j.needs_update
              ? t("rh.t.sub.noFinding", { n: j.number })
              : t("rh.t.sub.job", { n: j.number })
          }
          tag={
            j.needs_update ? (
              <Tag tone="w" icon="pen">
                {t("rh.t.tag.needsNote")}
              </Tag>
            ) : undefined
          }
          to={to}
          act={say(j.needs_update ? "rh.act.sayIt" : "rh.act.logWork")}
        />
      );
    }
    const isNext = j.job_id === next?.job_id;
    return (
      <Row
        key={j.job_id}
        i={i}
        k={isNext ? "next" : "open"}
        tm={
          isNext && j.visit_time
            ? t("rh.t.tm.next", { time: clock(j.visit_time) })
            : t(dayKey(j), { time: j.visit_time ? clock(j.visit_time) : "" })
        }
        title={[label(j), pickLine(lang, j.complaint)].filter(Boolean).join(", ")}
        sub={[t("rh.t.sub.job", { n: j.number }), pickField(lang, j, "place")]
          .filter(Boolean)
          .join(" · ")}
        tag={
          isNext ? (
            <Tag tone="v">{t("rh.t.tag.nextUp")}</Tag>
          ) : j.status === "waiting_parts" ? (
            <Tag tone="w">{t("rh.t.tag.parts")}</Tag>
          ) : undefined
        }
        to={to}
        act={isNext ? say("rh.act.start") : undefined}
      />
    );
  };

  // "In 1 h 10 min" until the visit time, when the visit is today and still ahead.
  const left = (() => {
    if (!next?.visit_time || (next.due && next.due !== home.day)) return null;
    const [h, m] = next.visit_time.split(":").map(Number);
    const ist = new Date(now.getTime() + IST_MS);
    const mins = h * 60 + m - (ist.getUTCHours() * 60 + ist.getUTCMinutes());
    if (mins <= 0) return null;
    return mins < 60
      ? t("rh.t.in.min", { n: mins })
      : t("rh.t.in.hm", { h: Math.floor(mins / 60), m: mins % 60 });
  })();
  const loc = lang === "en" ? "en-IN" : `${lang}-IN`;
  const waitNames = home.jobs
    .filter((j) => j.needs_update)
    .map(who)
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  const maxDone = Math.max(...home.week.map((d) => d.done), 1);
  const reqTag = (r: Reqs["requests"][number]) =>
    r.decision === "approved" ? (
      <Tag tone="v" icon="check">
        {t("rh.t.req.approved")}
      </Tag>
    ) : r.decision === "sent_back" ? (
      <Tag tone="late">
        {r.reason
          ? t("rh.t.req.sentWhy", {
              reason: REASONS.has(r.reason) ? t(`reason.${r.reason}`) : r.reason,
            })
          : t("rh.t.req.sent")}
      </Tag>
    ) : (
      <Tag tone="w">{t("rh.t.req.pending")}</Tag>
    );

  return (
    <WebShell>
      <div className="sh">
        <div className="sh-head sh-in">
          <div>
            <h1 className="sh-h1">{t(greetKey(istHour()), { name })}</h1>
            <p className="sh-sub">{sub}</p>
          </div>
          <div className="sh-btns">
            <button type="button" className="sh-btn w" onClick={() => go("/jobs")}>
              <RIc n="file" s={15} w={2.25} />
              {t("rh.btn.jobCards")}
            </button>
            <button type="button" className="sh-btn w" onClick={() => go("/my-work")}>
              <RIc n="user" s={15} w={2.25} />
              {t("nav.mywork")}
            </button>
          </div>
        </div>
        <CommandBar say={SAY} />
        <div className="sh-grid">
          <section className="sh-card rh-card sh-in" style={{ "--i": 2 } as never}>
            <div className="sh-sec">
              <h2>
                {t("rh.t.day.title")}
                <span className="sh-n">
                  {need ? t("rh.t.day.toUpdate", { n: need }) : t("rh.t.day.upToDate")}
                </span>
              </h2>
              <span className="sh-hint">
                {t("rh.t.day.jobs", { date: weekdayDate(lang, now), n: home.counts.today })}
              </span>
            </div>
            {home.jobs.length === 0 ? (
              <p className="sh-empty-line">{t("rh.t.day.empty")}</p>
            ) : (
              <div className="sh-tl rh-tl">
                {home.jobs.slice(0, MAX_ROWS).map((j, k) => jobRow(j, k + 3))}
              </div>
            )}
          </section>
          <div className="rh-stack">
            {feature ? (
              <section className="sh-card green rh-next sh-in" style={{ "--i": 3 } as never}>
                <div className="top">
                  <div className="sh-lbl">
                    <RIc n="clock" s={14} w={2.25} />
                    {next
                      ? next.visit_time
                        ? t("rh.t.next.label", { time: clock(next.visit_time) })
                        : t("rh.t.next.labelNoTime")
                      : t("rh.t.cur.label")}
                  </div>
                  {next ? (
                    left ? (
                      <span className="sh-tag v" style={{ background: "#fff" }}>
                        {left}
                      </span>
                    ) : null
                  ) : (
                    <span className="sh-tag v" style={{ background: "#fff" }}>
                      {t("rh.t.started")}
                    </span>
                  )}
                </div>
                <div className="who">
                  <span className="a">{initial(who(feature))}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="nm">{who(feature)}</div>
                    <div className="meta">
                      <span>
                        <RIc n="car" s={15} />
                        {[
                          veh(feature),
                          feature.plate_last4 ? t("rh.t.plate", { n: feature.plate_last4 }) : "",
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                      {feature.place ? (
                        <span>
                          <RIc n="pin" s={15} />
                          {pickField(lang, feature, "place")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="what">
                  <small>{t("rh.t.what")}</small>
                  <b>{pickLine(lang, feature.complaint) || t("rh.t.what.none")}</b>
                  {feature.last_update?.text ? (
                    <span>
                      {t("rh.t.lastNote", { text: pickLine(lang, feature.last_update.text) })}
                    </span>
                  ) : null}
                </div>
                <div className="acts">
                  <button type="button" className="sh-btn w" onClick={voice.startListening}>
                    <RIc n="mic" s={15} w={2.25} />
                    {t(next ? "rh.act.startJob" : "rh.act.logWork")}
                  </button>
                  <button
                    type="button"
                    className="sh-btn g"
                    onClick={(e) =>
                      witty.show(
                        e.currentTarget,
                        "pin",
                        t("rh.w.dir.title", { who: who(feature) }),
                        [1, 2, 3, 4].map((k) => t(`rh.w.dir.s${k}`)),
                      )
                    }
                  >
                    <RIc n="pin" s={15} w={2.25} />
                    {t("rh.act.directions")}
                  </button>
                  <Link
                    to={`/jobs/${feature.job_id}`}
                    className="sh-btn g end"
                    style={{ textDecoration: "none" }}
                  >
                    {t("rh.act.openJob")}
                    <RIc n="chev" s={14} w={2.5} />
                  </Link>
                </div>
              </section>
            ) : null}
            <div className="rh-tiles two">
              <Link
                to="/my-work"
                className="sh-card go rh-tile sh-in"
                style={{ "--i": 4, padding: "14px 16px" } as never}
              >
                <div className="sh-lbl">
                  <RIc n="check" s={15} w={2.5} />
                  {t("rh.t.week")}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "space-between",
                    marginTop: 8,
                  }}
                >
                  <div className="sh-big" style={{ fontSize: 44 }}>
                    <Count value={home.counts.done_week} id="home:tech-week" />
                  </div>
                  <div className="rh-wk" aria-hidden="true">
                    {home.week.map((d, k) => (
                      <div key={d.day}>
                        <i
                          style={
                            {
                              "--i": k,
                              height: Math.max(4, (d.done / maxDone) * 44),
                              background: k === home.week.length - 1 ? "var(--g)" : "#bfe8d6",
                            } as never
                          }
                        />
                        <small>
                          {new Date(`${d.day}T12:00:00Z`).toLocaleDateString(loc, {
                            weekday: "narrow",
                            timeZone: "UTC",
                          })}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>
              </Link>
              <Link
                to="/jobs"
                className="sh-card go rh-tile sh-in"
                style={
                  {
                    "--i": 5,
                    padding: "14px 16px",
                    background: need ? "var(--warn-soft)" : "var(--soft)",
                  } as never
                }
              >
                <div className="sh-lbl" style={{ color: need ? "var(--warn)" : "var(--gd)" }}>
                  <RIc n="pen" s={15} w={2.25} />
                  {t("rh.t.wait")}
                </div>
                <div className="sh-big" style={{ fontSize: 44, marginTop: 8 }}>
                  <Count value={need} id="home:tech-wait" />
                </div>
                <div className="sub">{need ? waitNames : t("rh.t.wait.none")}</div>
              </Link>
            </div>
            <section className="sh-card rh-reqs sh-in" style={{ "--i": 6 } as never}>
              <div className="sh-sec">
                <h2>{t("rh.t.req.title")}</h2>
              </div>
              {requests.length === 0 ? (
                <p className="sh-empty-line" style={{ padding: "0 8px 8px" }}>
                  {t("rh.t.req.empty")}
                </p>
              ) : (
                requests.map((r, k) => (
                  <Link
                    key={r.update_id}
                    to={`/jobs/${r.job_id}`}
                    className="sh-row sh-in"
                    style={{ "--i": k + 5 } as never}
                  >
                    <span className={`sh-av ${TONES[k % TONES.length]}`}>{initial(who(r))}</span>
                    <div className="t">
                      <b>{pickLine(lang, r.text) || veh(r)}</b>
                      <span>{t("rh.t.req.job", { who: who(r) })}</span>
                    </div>
                    {reqTag(r)}
                  </Link>
                ))
              )}
            </section>
          </div>
        </div>
        {witty.node}
      </div>
    </WebShell>
  );
}
