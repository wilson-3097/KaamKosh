// The R3 Insights blocks shared by the web and phone pages: the headline and book, the month bars, the month
// tabs and the still-to-collect slips. Money and counts are Hanken 600 tabular, never mono.
import { type CSSProperties, useState } from "react";
import { Link } from "react-router-dom";
import { loadFailedKey } from "@/api/errors.js";
import { IconButton } from "@/components/ts/r3/IconButton.tsx";
import { StateChip } from "@/components/ts/r3/StateChip.tsx";
import { owedOf, pendingOf } from "@/data/derive.js";
import { useSummary } from "@/data/queries.js";
import { pickField, pickLine, useLang, useT as useTranslate } from "@/i18n/index.jsx";
import { chartMonth, dateLabel, jobsCount, money, shortDate } from "@/lib/format.js";
import { useCountUp } from "@/lib/motion.ts";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";
import { niceAxis, thirtyDaysFrom } from "./insightsModel.ts";

/** The translator, typed so `vars` is optional (the JS hook infers two required arguments). */
const useT = () =>
  useTranslate() as (key: string, vars?: Record<string, string | number>) => string;

const NUM: CSSProperties = {
  fontFamily: "var(--font-sans)",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
};
const MUTED: CSSProperties = { color: "var(--ink-muted)" };
const SPLIT = "\u0001";

/** "December", "दिसंबर": the whole month name (the shared chartMonth is the short one). */
function fullMonth(lang: string, key: string): string {
  const day = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1));
  return new Intl.DateTimeFormat(`${lang}-IN`, { month: "long", timeZone: "UTC" }).format(day);
}

/** "December 2026". */
export const monthName = (lang: string, key: string) =>
  `${fullMonth(lang, key)} ${key.slice(0, 4)}`;

/** The line under "Hisaab for": the month, or the real days of the 30-day view. */
export function useRangeLine(month: string | undefined, thirty: boolean, today: string): string {
  const t = useT();
  const { lang } = useLang();
  if (thirty) {
    return t("r3.insights.last30", {
      from: shortDate(lang, thirtyDaysFrom(today)),
      to: shortDate(lang, today),
    });
  }
  return month ? `${t("r3.insights.hisaabFor")} ${monthName(lang, month)}` : "";
}

function Amount({ n, id }: { n: number; id: string }) {
  const shown = useCountUp(Math.abs(n), "hisaab.hero");
  return <span data-testid={id}>{money(shown)}</span>;
}

type Headline = { earned: number; spent: number; month: string; current?: string; thirty: boolean };

/** "You kept ₹6,300 in December": the amount in neem, or in vermilion when short. Empty month says so. */
export function Hero({ h, mobile = false }: { h: Headline; mobile?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const kept = h.earned - h.spent;
  const none = h.earned === 0 && h.spent === 0;
  const when = h.thirty
    ? t("r3.insights.whenLast30")
    : h.month === h.current
      ? t("r3.insights.whenThis")
      : t("r3.insights.whenIn", { month: fullMonth(lang, h.month) });
  const short = kept < 0;
  const parts = none
    ? [t("r3.insights.emptyMonth", { month: fullMonth(lang, h.month) })]
    : t(short ? "r3.insights.heroShort" : "r3.insights.heroKept", { amount: SPLIT, when }).split(
        SPLIT,
      );
  return (
    <h1
      style={{
        margin: "10px 0 0",
        fontFamily: "var(--font-display)",
        fontWeight: 800,
        fontSize: mobile ? "var(--t34)" : "var(--t64)",
        letterSpacing: "-.05em",
        lineHeight: mobile ? 1.02 : 1,
        maxWidth: mobile ? undefined : 760,
        textWrap: "balance",
      }}
    >
      {parts[0]}
      {parts.length > 1 ? (
        <mark
          key={h.month}
          style={{
            background:
              !mobile && short
                ? "linear-gradient(transparent 62%, var(--verm-soft) 62% 90%, transparent 90%)"
                : "none",
            color: short && mobile ? "var(--verm)" : "var(--neem-text)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <Amount n={kept} id="hero-amount" />
        </mark>
      ) : null}
      {parts[1]}
    </h1>
  );
}

type Figures = {
  earned: { value: number; jobs: number; last_month: number };
  spent: { value: number };
};

/** Earned, minus spent, equals kept (or short by): a ledger. `mobile` stacks it as lines. */
export function Book({
  data,
  none,
  mobile = false,
}: {
  data: Figures;
  none: boolean;
  mobile?: boolean;
}) {
  const t = useT();
  const { lang } = useLang();
  const kept = data.earned.value - data.spent.value;
  const note = none
    ? t(mobile ? "r3.insights.emptyHintMob" : "r3.insights.emptyHint")
    : data.earned.jobs > 0
      ? data.earned.last_month > 0
        ? t("r3.insights.jobsLast", {
            jobs: jobsCount(lang, data.earned.jobs),
            amount: money(data.earned.last_month),
          })
        : jobsCount(lang, data.earned.jobs)
      : "";
  const cells: [string, string, string, string, CSSProperties?][] = [
    ["+", t("r3.insights.earned"), money(data.earned.value), note],
    ["−", t("r3.insights.spent"), money(data.spent.value), ""],
    [
      "=",
      t(kept < 0 ? "r3.insights.shortBy" : "r3.insights.kept"),
      money(Math.abs(kept)),
      "",
      { color: kept < 0 ? "var(--verm)" : "var(--neem-text)" },
    ],
  ];
  return (
    <div
      style={{
        marginTop: mobile ? 18 : 26,
        borderTop: "1.5px solid var(--ink)",
        maxWidth: mobile ? undefined : 720,
        display: mobile ? "block" : "grid",
        gridTemplateColumns: mobile ? undefined : "repeat(3, 1fr)",
      }}
    >
      {cells.map(([op, label, value, sub, tone], i) => (
        <div
          key={label}
          style={
            mobile
              ? {
                  display: "grid",
                  gridTemplateColumns: "18px 1fr auto",
                  alignItems: "baseline",
                  padding: "10px 0",
                  borderBottom: i < 2 ? "1px solid var(--rule)" : 0,
                }
              : {
                  padding: i === 0 ? "12px 20px 14px 0" : "12px 20px 14px 20px",
                  borderLeft: i === 0 ? 0 : "1px solid var(--rule)",
                }
          }
        >
          <span style={{ ...MUTED, fontSize: "var(--t15)" }}>
            <span style={{ marginRight: mobile ? 0 : 6 }}>{op}</span>
            {mobile ? null : label}
          </span>
          {mobile ? <span>{label}</span> : null}
          <span
            style={{
              ...NUM,
              fontSize: mobile ? "var(--t20)" : "var(--t34)",
              letterSpacing: "-.02em",
              display: "block",
              marginTop: mobile ? 0 : 2,
              ...tone,
            }}
          >
            {value}
          </span>
          {sub ? (
            <span
              style={{
                ...MUTED,
                fontSize: "var(--t13)",
                gridColumn: mobile ? "2 / 4" : undefined,
                display: "block",
                marginTop: mobile ? 0 : 4,
              }}
            >
              {sub}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export type Bar = { month: string; earned: number; spent: number };

/** The bars, one pair per month; each is a button. The picked month is full strength, the rest 45%. */
export function MonthChart({
  months,
  selected,
  onPick,
  compact = false,
}: {
  months: Bar[];
  selected: string | null;
  onPick: (month: string) => void;
  compact?: boolean;
}) {
  const t = useT();
  const { lang } = useLang();
  const [tip, setTip] = useState<number | null>(null);
  const plot = compact ? 160 : 272;
  const barW = compact ? 14 : 26;
  const max = Math.max(0, ...months.flatMap((m) => [m.earned, m.spent]));
  const { top, step } = niceAxis(max);
  // Nothing plotted: only the baseline, not a 0 and 1 scale over an empty chart.
  const ticks =
    max > 0 ? Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) : [0];
  const axis = compact ? 0 : 52;
  const kLabel = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));
  const bar = (value: number, color: string, month: string) => (
    <i
      style={{
        width: barW,
        height: Math.max(value > 0 ? 3 : 0, Math.round((value / top) * plot)),
        background: color,
        borderRadius: "5px 5px 2px 2px",
        opacity: selected === null || selected === month ? 1 : 0.45,
        transition: "opacity 200ms",
      }}
    />
  );
  return (
    <div>
      <div
        style={{
          position: "relative",
          height: plot + 28,
          marginTop: 14,
          display: "grid",
          gridTemplateColumns: `${axis}px repeat(${months.length}, 1fr)`,
        }}
      >
        {compact ? null : (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 28,
              pointerEvents: "none",
            }}
          >
            {ticks.map((v) => (
              <span
                key={v}
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: (v / top) * plot,
                  borderTop: v ? "1px dashed var(--rule)" : "1.5px solid var(--ink-2)",
                  fontSize: "var(--t12)",
                  color: "var(--ink-muted)",
                  lineHeight: 0,
                  ...NUM,
                  fontWeight: 400,
                }}
              >
                <b
                  style={{
                    display: "inline-block",
                    width: 44,
                    textAlign: "right",
                    fontWeight: 400,
                    background: "var(--card)",
                  }}
                >
                  {kLabel(v)}
                </b>
              </span>
            ))}
          </div>
        )}
        {months.map((m, i) => {
          const on = selected === m.month;
          return (
            <button
              key={m.month}
              type="button"
              aria-pressed={on}
              aria-label={t("r3.insights.chartBar", {
                month: fullMonth(lang, m.month),
                earned: money(m.earned),
                spent: money(m.spent),
              })}
              onClick={() => onPick(m.month)}
              onMouseEnter={() => setTip(i)}
              onMouseLeave={() => setTip(null)}
              onFocus={() => setTip(i)}
              onBlur={() => setTip(null)}
              style={{
                gridColumn: i + 2,
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                padding: 0,
                border: 0,
                borderRadius: 8,
                background: on ? "var(--paper-2)" : "transparent",
                cursor: "pointer",
                color: "inherit",
                font: "inherit",
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: compact ? 3 : 5,
                  height: plot,
                }}
              >
                {bar(m.earned, "var(--neem)", m.month)}
                {bar(m.spent, "var(--ink)", m.month)}
              </span>
              <span
                style={{
                  height: 28,
                  display: "grid",
                  placeItems: "center",
                  fontSize: "var(--t13)",
                  color: on ? "var(--ink)" : "var(--ink-muted)",
                  fontWeight: on ? 700 : 500,
                }}
              >
                {chartMonth(lang, m.month, "short")}
              </span>
              {tip === i && !compact ? (
                <span
                  role="tooltip"
                  style={{
                    position: "absolute",
                    top: 0,
                    [i >= months.length / 2 ? "right" : "left"]: "100%",
                    width: 184,
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: "var(--ink)",
                    color: "var(--paper)",
                    fontSize: "var(--t13)",
                    boxShadow: "var(--sh-raise, 0 8px 24px rgb(0 0 0 / .2))",
                    pointerEvents: "none",
                    zIndex: 4,
                    textAlign: "left",
                  }}
                >
                  <b style={{ display: "block", marginBottom: 6 }}>{fullMonth(lang, m.month)}</b>
                  {(
                    [
                      [t("r3.insights.earned"), m.earned],
                      [t("r3.insights.spent"), m.spent],
                    ] as [string, number][]
                  ).map(([k, v]) => (
                    <span key={k} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>{k}</span>
                      <span style={NUM}>{money(v)}</span>
                    </span>
                  ))}
                  <span
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginTop: 6,
                      paddingTop: 6,
                      borderTop: "1px solid rgb(255 255 255 / .25)",
                    }}
                  >
                    <span>
                      {t(m.earned < m.spent ? "r3.insights.shortBy" : "r3.insights.kept")}
                    </span>
                    <span style={NUM}>{money(Math.abs(m.earned - m.spent))}</span>
                  </span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The sticky phone row of month pills; the picked one is neem. */
export function MonthTabs({
  months,
  selected,
  onPick,
}: {
  months: Bar[];
  selected: string | null;
  onPick: (month: string) => void;
}) {
  const t = useT();
  const { lang } = useLang();
  return (
    <div
      role="toolbar"
      aria-label={t("r3.insights.months")}
      style={{
        position: "sticky",
        top: 0,
        zIndex: 4,
        display: "flex",
        gap: 4,
        padding: "8px 0",
        background: "var(--paper)",
      }}
    >
      {months.map((m) => {
        const on = selected === m.month;
        return (
          <button
            key={m.month}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(m.month)}
            style={{
              flex: 1,
              height: 44,
              padding: 0,
              border: 0,
              borderRadius: 999,
              background: on ? "var(--neem)" : "transparent",
              color: on ? "var(--neem-ink)" : "var(--ink-muted)",
              fontFamily: "inherit",
              fontSize: "var(--t13)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {chartMonth(lang, m.month, "short")}
          </button>
        );
      })}
    </div>
  );
}

type Job = import("@/api/types.js").JobSummary & { cost?: number; profit?: number | null };
const MAX_SLIPS = 6;

/** Still to collect: the sum, who owes most, and one slip per job with its state chip and a reminder bell. */
export function StillToCollect({
  mobile = false,
  wide = false,
  onRemind,
}: {
  mobile?: boolean;
  /** The web band: slips side by side across the page instead of one column. */
  wide?: boolean;
  onRemind: (jobId: number) => void;
}) {
  const t = useT();
  const { lang } = useLang();
  const summary = useSummary();
  const s = summary.data;
  const owing = pendingOf(
    s
      ? ((s as { pending_jobs?: Job[] }).pending_jobs ??
          (s as { pending?: { jobs: Job[] } }).pending?.jobs ??
          [])
      : [],
  );
  const byWho = new Map<string, number>();
  for (const j of owing.jobs) {
    const who = pickField(lang, j, "customer");
    if (who) byWho.set(who, (byWho.get(who) ?? 0) + owedOf(j));
  }
  const top = [...byWho].sort((a, b) => b[1] - a[1])[0]?.[0];
  const shown = owing.jobs.slice(0, MAX_SLIPS);
  if (!s) {
    // Not loaded or failed: never draw 0 and "everything is paid" for money that may be owed.
    return (
      <section
        aria-labelledby="still-h"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
      >
        <h2
          id="still-h"
          style={{
            margin: 0,
            fontSize: mobile ? "var(--t20)" : "var(--t15)",
            fontFamily: "var(--font-display)",
            fontWeight: 700,
          }}
        >
          {t("r3.insights.still")}
        </h2>
        {summary.isError ? (
          <span role="alert" style={{ ...MUTED, fontSize: "var(--t13)" }}>
            {t(loadFailedKey(summary.error))}{" "}
            <button
              type="button"
              className="kk-btn-reset"
              onClick={() => summary.refetch()}
              style={{
                minHeight: 44,
                padding: "0 4px",
                fontWeight: 700,
                color: "var(--neem-text, #0b7a57)",
                cursor: "pointer",
              }}
            >
              {t("action.retry")}
            </button>
          </span>
        ) : (
          <div
            role="status"
            aria-busy="true"
            style={{ height: 48, borderRadius: 12, background: "var(--field)" }}
          />
        )}
      </section>
    );
  }
  const cols = shown.length <= 3 ? Math.max(1, shown.length) : shown.length === 4 ? 2 : 3;
  return (
    <section aria-labelledby="still-h" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <h2
          id="still-h"
          style={{
            margin: 0,
            fontSize: mobile ? "var(--t20)" : "var(--t15)",
            fontFamily: "var(--font-display)",
            fontWeight: 700,
          }}
        >
          {t("r3.insights.still")}
        </h2>
        {mobile ? (
          <span style={{ ...NUM, fontSize: "var(--t26)" }}>{money(owing.total)}</span>
        ) : null}
      </div>
      {mobile ? null : (
        <span style={{ ...NUM, fontSize: "var(--t48)", lineHeight: 1.1 }}>
          {money(owing.total)}
        </span>
      )}
      <span style={{ ...MUTED, fontSize: "var(--t13)" }}>
        {owing.count === 0
          ? t("r3.insights.stillNone")
          : top
            ? t("r3.insights.stillSub2", { jobs: jobsCount(lang, owing.count), who: top })
            : jobsCount(lang, owing.count)}
      </span>
      <div
        style={{
          display: "grid",
          gap: 12,
          marginTop: 12,
          // The web page is 1025px or wider, so `cols` always fit; 4 slips make 2 x 2, no gap in a row.
          gridTemplateColumns: wide ? `repeat(${cols}, minmax(0, 1fr))` : undefined,
        }}
      >
        {shown.map((job: Job) => {
          const part = job.paid > 0;
          const profit = (job.cost ?? 0) > 0 ? job.profit : null;
          return (
            <article
              key={job.id}
              data-slip={job.id}
              style={{
                position: "relative",
                padding: "12px 14px 12px 20px",
                borderRadius: 12,
                background: "var(--card)",
                border: "1px solid var(--rule)",
                overflow: "hidden",
              }}
            >
              <i
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 6,
                  background: "var(--warn)",
                }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>
                    {pickField(lang, job, "customer") || t("reply.noCustomer")}
                  </div>
                  <div style={{ ...MUTED, fontSize: "var(--t13)" }}>{pickLine(lang, job.work)}</div>
                  <div style={{ ...MUTED, fontSize: "var(--t12)" }}>
                    {t("r3.insights.jobMeta", {
                      n: job.number,
                      date: dateLabel(lang, job.created_at || job.at),
                    })}
                  </div>
                </div>
                <div style={{ textAlign: "right", flex: "none" }}>
                  <b style={{ ...NUM, fontSize: "var(--t17)" }}>{money(owedOf(job))}</b>
                  <div style={{ ...MUTED, fontSize: "var(--t12)" }}>
                    {part ? t("r3.insights.leftOf", { amount: money(job.total) }) : null}
                  </div>
                  {profit !== null && profit !== undefined ? (
                    <div
                      style={{
                        fontSize: "var(--t12)",
                        color: isLoss(profit) ? LOSS_COLOR : "var(--neem-text)",
                      }}
                    >
                      {t(profitKey(profit, "job.profit", "job.loss"))} {profitMoney(profit)}
                    </div>
                  ) : null}
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 8,
                  paddingTop: 8,
                  borderTop: "1px dashed var(--rule)",
                }}
              >
                <StateChip
                  label={part ? t("pay.partial") : t("r3.insights.chipNotPaid")}
                  tone={{ bg: "var(--warn-soft)", fg: "var(--warn)" }}
                />
                <IconButton
                  icon="bell"
                  sm
                  aria-label={t("r3.insights.sendReminder")}
                  onClick={() => onRemind(job.id)}
                />
              </div>
            </article>
          );
        })}
      </div>
      {owing.count > shown.length ? (
        <Link
          to="/jobs?filter=pending"
          style={{
            marginTop: 8,
            color: "var(--neem-text)",
            fontWeight: 600,
            fontSize: "var(--t13)",
          }}
        >
          {t("r3.insights.moreJobs", { n: owing.count })}
        </Link>
      ) : null}
    </section>
  );
}

/** The Earned (neem) and Spent (ink) key of the bars. */
export function Legend() {
  const t = useT();
  const dot = (color: string): CSSProperties => ({
    width: 12,
    height: 12,
    borderRadius: 3,
    background: color,
  });
  return (
    <div style={{ display: "flex", gap: 18, fontSize: "var(--t13)", color: "var(--ink-muted)" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
        <i style={dot("var(--neem)")} />
        {t("r3.insights.earned")}
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
        <i style={dot("var(--ink)")} />
        {t("r3.insights.spent")}
      </span>
    </div>
  );
}
