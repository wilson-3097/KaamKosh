// The phone customer page (direction B): compact header, collapsed summary, action tiles, jobs as a month timeline, billed-by-month chart.
import { type ReactNode, useRef, useState } from "react";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import {
  EmptyHint,
  HeroCard,
  SectionHead,
  SpeakButton,
  StatusIcon,
} from "@/components/ts/m/redesign/index.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { chartMonth, dueText, istDay, money, monthDay, monthYearLocal } from "@/lib/format.js";
import { prefersReducedMotion, riseStyle } from "@/lib/motion.ts";
import { customerProfit } from "@/lib/profit.js";
import { payState } from "../view.js";
import { heroMoney, jobKind, monthBars, type PageJob } from "./heroData.ts";

type T = (key: string, vars?: Record<string, unknown>) => string;
const CARD = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  overflow: "hidden",
} as const;
const BTN = {
  minHeight: 48,
  borderRadius: 999,
  border: 0,
  padding: "0 18px",
  fontFamily: "inherit",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
} as const;

function Ring({ pct, label }: { pct: number; label: string }) {
  const c = 2 * Math.PI * 25;
  return (
    <div role="img" aria-label={label} style={{ position: "relative", width: 60, height: 60 }}>
      <svg
        viewBox="0 0 60 60"
        width="60"
        height="60"
        aria-hidden="true"
        fill="none"
        strokeWidth="6"
      >
        <circle cx="30" cy="30" r="25" stroke="rgb(255 255 255 / 0.12)" />
        <circle
          cx="30"
          cy="30"
          r="25"
          stroke="var(--neem-on-dark, #1dc98c)"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          transform="rotate(-90 30 30)"
        />
      </svg>
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          fontSize: 13,
          fontWeight: 700,
        }}
      >
        {pct}%
      </span>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <small
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          color: "var(--on-shell-muted)",
          fontSize: 12,
        }}
      >
        <Icon name={icon} size={14} strokeWidth={2} style={undefined} />
        {label}
      </small>
      <b
        style={{
          fontSize: 15,
          fontVariantNumeric: "tabular-nums",
          overflowWrap: "anywhere",
          color: accent ? "var(--neem-on-dark, #1dc98c)" : undefined,
        }}
      >
        {value}
      </b>
    </div>
  );
}

/** Compact header: avatar, name, "N jobs · since Aug", the owed pill (TO COLLECT) and Remind when something is owed. */
export function CustomerHeader({
  name,
  phone,
  sub,
  jobs,
  owner,
  onRemind,
}: {
  name: string;
  phone: string | null | undefined;
  sub: string;
  jobs: PageJob[];
  owner: boolean;
  onRemind: () => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const m = heroMoney(jobs);
  const since = jobs.map((j) => j.created_at || j.at).sort()[0];
  const subtitle = since
    ? `${sub} · ${t("rd.customer.since", { month: monthYearLocal(lang, since, { short: true }) })}`
    : sub;
  const owed = owner && m.billed > 0 && m.owed > 0;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Avatar
          name={name}
          photo={null}
          phone={phone}
          size={44}
          style={{ width: 44, height: 44 }}
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <b
            style={{
              display: "block",
              fontSize: 20,
              letterSpacing: "-0.01em",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {name}
          </b>
          <small style={{ color: "var(--muted)", fontSize: 13 }}>{subtitle}</small>
        </div>
        {owner && m.billed > 0 ? (
          <span
            style={{
              flex: "none",
              minHeight: 36,
              padding: "0 14px",
              borderRadius: 999,
              display: "inline-flex",
              alignItems: "center",
              background: owed ? "var(--shell)" : "var(--success-soft)",
              color: owed ? "var(--on-shell, #fff)" : "var(--success-text, var(--success))",
              fontWeight: 800,
              fontSize: 14,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {owed ? money(m.owed) : t("rd.customer.allPaid")}
          </span>
        ) : null}
      </div>
      {owner && m.billed <= 0 ? (
        <small style={{ color: "var(--muted)", fontSize: 13 }}>{t("rd.customer.noBill")}</small>
      ) : null}
      {owed ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <small style={{ color: "var(--muted)", fontSize: 13, flex: 1 }}>
            {t("rd.customer.toCollect")}
          </small>
          <button
            type="button"
            onClick={onRemind}
            style={{ ...BTN, background: "var(--neem)", color: "var(--neem-ink)" }}
          >
            <Icon name="bell" size={18} strokeWidth={2.5} style={undefined} />
            {t("rd.customer.remind", { name })}
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** The collapsed-by-default summary card: collected ring, Billed and Paid (no profit: that is shown only on an open job). */
export function CustomerSummary({ name, jobs }: { name: string; jobs: PageJob[] }) {
  const t = useT() as T;
  const [open, setOpen] = useState(false);
  const m = heroMoney(jobs);
  return (
    <section
      style={{
        background: "var(--shell)",
        color: "var(--on-shell, #fff)",
        borderRadius: "var(--r-card)",
        border: "1px solid var(--line-a-dark)",
        boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.08)",
        padding: "0 var(--pad-card)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          style={{
            flex: 1,
            minHeight: 48,
            display: "flex",
            alignItems: "center",
            gap: 8,
            border: 0,
            background: "transparent",
            color: "inherit",
            font: "inherit",
            fontWeight: 700,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          {t("rd.b.summary")}
          <span
            aria-hidden="true"
            style={{ display: "inline-flex", transform: open ? "rotate(180deg)" : undefined }}
          >
            <Icon name="chevron-down" size={18} strokeWidth={2} style={undefined} />
          </span>
        </button>
        <SpeakButton text={heroSay(t, name, jobs)} label={t("rd.customer.read")} dark />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateRows: open ? "1fr" : "0fr",
          opacity: open ? 1 : 0,
          transition: prefersReducedMotion()
            ? "none"
            : "grid-template-rows var(--dur-sheet) var(--ease-out), opacity var(--dur-sheet) var(--ease-out)",
        }}
      >
        <div style={{ overflow: "hidden" }} inert={!open}>
          <div style={{ padding: "4px 0 var(--pad-card)" }}>
            {m.billed > 0 ? (
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                {m.pct !== null ? (
                  <Ring pct={m.pct} label={t("rd.customer.collected", { pct: m.pct })} />
                ) : null}
                <Stat icon="wallet" label={t("rd.customer.billed")} value={money(m.billed)} />
                <Stat icon="coin" label={t("rd.customer.paid")} value={money(m.paid)} />
              </div>
            ) : (
              <p style={{ margin: 0, color: "var(--on-shell-muted)", fontSize: 14 }}>
                {t("rd.customer.noBill")}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Hero (used by the web page): avatar, name, "N jobs · since Aug", collected ring, TO COLLECT, Billed / Paid / Profit, Remind. */
export function CustomerHero({
  name,
  phone,
  sub,
  jobs,
  owner,
  onRemind,
}: {
  name: string;
  phone: string | null | undefined;
  sub: string;
  jobs: PageJob[];
  owner: boolean;
  onRemind: () => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const m = heroMoney(jobs);
  const profit = customerProfit(jobs) as number | null;
  const since = jobs.map((j) => j.created_at || j.at).sort()[0];
  const subtitle = since
    ? `${sub} · ${t("rd.customer.since", { month: monthYearLocal(lang, since, { short: true }) })}`
    : sub;
  const money$ = owner && m.billed > 0;
  const stats = money$ ? (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: profit === null ? "1fr 1fr" : "1fr 1fr 1fr",
        gap: 10,
        marginTop: 16,
        paddingTop: 14,
        borderTop: "1px solid var(--line-a-dark)",
      }}
    >
      <Stat icon="wallet" label={t("rd.customer.billed")} value={money(m.billed)} />
      <Stat icon="coin" label={t("rd.customer.paid")} value={money(m.paid)} />
      {profit === null ? null : (
        <Stat
          icon="zap"
          label={t("rd.customer.profit")}
          value={money(profit)}
          accent={profit >= 0}
        />
      )}
    </div>
  ) : null;
  return (
    <HeroCard
      title={name}
      subtitle={subtitle}
      leading={
        <Avatar
          name={name}
          photo={null}
          phone={phone}
          size={48}
          style={{ width: 48, height: 48 }}
        />
      }
      trailing={
        money$ && m.pct !== null ? (
          <Ring pct={m.pct} label={t("rd.customer.collected", { pct: m.pct })} />
        ) : null
      }
      big={money$ ? (m.owed > 0 ? money(m.owed) : t("rd.customer.allPaid")) : undefined}
      bigLabel={money$ && m.owed > 0 ? t("rd.customer.toCollect") : undefined}
      actions={
        owner ? (
          <>
            {m.owed > 0 ? (
              <button
                type="button"
                onClick={onRemind}
                style={{ ...BTN, flex: 1, background: "var(--neem)", color: "var(--neem-ink)" }}
              >
                <Icon name="bell" size={18} strokeWidth={2.5} style={undefined} />
                {t("rd.customer.remind", { name })}
              </button>
            ) : (
              <span style={{ flex: 1 }} />
            )}
            <SpeakButton text={heroSay(t, name, jobs)} label={t("rd.customer.read")} dark />
          </>
        ) : null
      }
    >
      {owner && m.billed <= 0 ? (
        <p style={{ margin: "14px 0 0", color: "var(--on-shell-muted)", fontSize: 14 }}>
          {t("rd.customer.noBill")}
        </p>
      ) : null}
      {stats}
    </HeroCard>
  );
}

/** The sentence the hero's read-out says. */
export function heroSay(t: T, name: string, jobs: PageJob[]): string {
  const m = heroMoney(jobs);
  if (m.billed <= 0) return t("rd.customer.say.noBill", { name });
  const vars = { name, amount: money(m.owed), billed: money(m.billed), paid: money(m.paid) };
  return t(m.owed > 0 ? "rd.customer.say.owed" : "rd.customer.say.allPaid", vars);
}

function Tile({
  icon,
  tone,
  label,
  onClick,
  disabled,
}: {
  icon: string;
  tone: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        ...CARD,
        minHeight: 76,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        padding: 8,
        font: "inherit",
        fontSize: 13,
        fontWeight: 600,
        color: "inherit",
        cursor: "pointer",
      }}
    >
      <span
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          display: "grid",
          placeItems: "center",
          background: `var(--${tone}-soft)`,
          color: `var(--${tone}-text, var(--${tone}))`,
        }}
      >
        <Icon name={icon} size={18} strokeWidth={2} style={undefined} />
      </span>
      {label}
    </button>
  );
}

/** Three tiles: New job (a say-it hint), Got payment (owed only), Bill (the bill sheet). Owner only. */
export function ActionTiles({
  name,
  owed,
  busy,
  onPay,
  onBill,
}: {
  name: string;
  owed: boolean;
  busy?: boolean;
  onPay: () => void;
  onBill: () => void;
}) {
  const t = useT() as T;
  const [hint, setHint] = useState(false);
  return (
    <>
      <div
        style={{ display: "grid", gridTemplateColumns: `repeat(${owed ? 3 : 2}, 1fr)`, gap: 10 }}
      >
        <Tile
          icon="plus"
          tone="primary"
          label={t("rd.customer.tileNew")}
          onClick={() => setHint(!hint)}
        />
        {owed ? (
          <Tile
            icon="coin"
            tone="success"
            label={t("rd.customer.tilePay")}
            onClick={onPay}
            disabled={busy}
          />
        ) : null}
        <Tile icon="send" tone="warning" label={t("rd.customer.tileBill")} onClick={onBill} />
      </div>
      {hint ? (
        <EmptyHint
          icon={<Icon name="mic" size={22} strokeWidth={2} style={undefined} />}
          title={t("rd.customer.newTitle", { name })}
          hint={t("rd.customer.newHint")}
          sayPhrase={t("rd.customer.newSay", { name })}
        />
      ) : null}
    </>
  );
}

const HOLD_MS = 550;

function monthKey(job: PageJob) {
  return (istDay(new Date(job.created_at || job.at)) as string).slice(0, 7);
}

/** Jobs as a month timeline: sticky month label, a vertical line, a status dot and a compact card per job. A press and hold starts select mode (a tap opens the job). */
export function JobTimeline({
  jobs,
  owner,
  label,
  onOpen,
  onHold,
}: {
  jobs: PageJob[];
  owner: boolean;
  label: string;
  onOpen: (job: PageJob) => void;
  onHold?: (job: PageJob) => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const groups: { key: string; jobs: PageJob[] }[] = [];
  for (const job of jobs) {
    const key = monthKey(job);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.jobs.push(job);
    else groups.push({ key, jobs: [job] });
  }
  let n = 0;
  return (
    <section aria-label={label} data-part="timeline">
      {groups.map((group) => (
        <div key={group.key} data-month={group.key}>
          <div
            style={{
              position: "sticky",
              top: 0,
              zIndex: 2,
              padding: "10px 0 6px",
              background: "linear-gradient(var(--surface) 70%, transparent)",
              fontSize: 12,
              fontWeight: 800,
              color: "var(--muted)",
              letterSpacing: "0.02em",
            }}
          >
            {chartMonth(lang, group.key)} {group.key.slice(0, 4)}
          </div>
          {group.jobs.map((job) => {
            const pay = owner ? payState(job) : null;
            const due =
              job.due && job.status !== "completed"
                ? ` · ${dueText(lang, job.due, new Date(), { phrase: true })}`
                : "";
            const state = pay ? t(pay.key) : t(`status.${job.status}`);
            const step = n++;
            return (
              <div
                key={job.id}
                data-job={job.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "36px 1fr",
                  gap: 10,
                  position: "relative",
                  ...riseStyle(step),
                }}
                onPointerDown={() => {
                  if (!onHold) return;
                  held.current = false;
                  stop();
                  timer.current = setTimeout(() => {
                    held.current = true;
                    onHold(job);
                  }, HOLD_MS);
                }}
                onPointerUp={stop}
                onPointerLeave={stop}
                onPointerCancel={stop}
              >
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 17,
                    top: 0,
                    bottom: 0,
                    width: 2,
                    background: "var(--line-a)",
                  }}
                />
                <span style={{ position: "relative", zIndex: 1, marginTop: 8 }}>
                  <StatusIcon kind={jobKind(job, owner)} size={36} label={state} />
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (held.current) held.current = false;
                    else onOpen(job);
                  }}
                  style={{
                    ...CARD,
                    margin: "6px 0",
                    minHeight: 48,
                    padding: "12px 14px",
                    display: "grid",
                    gridTemplateColumns: "1fr auto",
                    gap: "2px 8px",
                    textAlign: "left",
                    font: "inherit",
                    color: "inherit",
                    cursor: "pointer",
                  }}
                >
                  <b
                    style={{
                      fontSize: 15,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {pickLine(lang, job.work as never)}
                  </b>
                  {owner && (job.total ?? 0) > 0 ? (
                    <b style={{ gridRow: "1 / 3", gridColumn: 2, alignSelf: "center" }}>
                      {money(job.total)}
                    </b>
                  ) : null}
                  <small style={{ fontSize: 12, color: "var(--muted)" }}>
                    {`${t("cp.jobLine", { no: job.number, day: monthDay(lang, job.created_at || job.at) })} · ${state}${due}`}
                  </small>
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

/** The sentence the jobs read-out says: the count, then each job with its bill and what is due. */
export function jobsSay(t: T, lang: string, jobs: PageJob[], owner: boolean): string {
  const list = jobs.slice(0, 5).map((job) => {
    const work = pickLine(lang, job.work as never) as string;
    if (!owner || !((job.total ?? 0) > 0)) return work;
    const base = t("rd.customer.say.job", { work, amount: money(job.total) });
    const left = payState(job)?.key === "pay.received" ? 0 : (job.due_amount ?? 0);
    return left > 0 ? `${base}, ${t("rd.customer.say.due", { amount: money(left) })}` : base;
  });
  const count = t(jobs.length === 1 ? "r3.customer.oneJob" : "r3.customer.nJobs", {
    n: jobs.length,
  });
  return t("rd.customer.say.jobs", { count, list: list.join(". ") });
}

/** Billed by month: bars from the real jobs; one month of data shows a hint instead. */
export function MonthChart({ jobs, name }: { jobs: PageJob[]; name: string }) {
  const t = useT() as T;
  const { lang } = useLang();
  const bars = monthBars(jobs);
  const top = Math.max(...bars.map((b) => b.total), 1);
  const say = t("rd.customer.say.months", {
    list: bars
      .map((b) =>
        t("rd.customer.say.month", { month: chartMonth(lang, b.key), amount: money(b.total) }),
      )
      .join(". "),
  });
  let body: ReactNode;
  if (bars.length < 2) {
    body = (
      <EmptyHint
        icon={<Icon name="history" size={22} strokeWidth={2} style={undefined} />}
        title={t("rd.customer.oneMonthTitle")}
        hint={t("rd.customer.oneMonthHint")}
        sayPhrase={t("rd.customer.newSay", { name })}
      />
    );
  } else {
    body = (
      <div
        role="img"
        aria-label={`${t("rd.customer.chart")}. ${say}`}
        style={{
          ...CARD,
          display: "flex",
          alignItems: "flex-end",
          gap: 10,
          height: 120,
          padding: "14px var(--pad-card) 8px",
        }}
      >
        {bars.map((b) => (
          <div
            key={b.key}
            style={{
              flex: 1,
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: 4,
            }}
          >
            <i
              style={{
                width: "100%",
                height: `${Math.max(6, Math.round((b.total / top) * 100))}%`,
                minHeight: 4,
                borderRadius: 6,
                background: "var(--primary)",
                display: "block",
              }}
            />
            <small style={{ fontSize: 11, color: "var(--muted)" }}>{chartMonth(lang, b.key)}</small>
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      <SectionHead
        title={t("rd.customer.months")}
        speakText={bars.length >= 2 ? say : undefined}
        speakLabel={t("rd.customer.read")}
      />
      {body}
    </>
  );
}
