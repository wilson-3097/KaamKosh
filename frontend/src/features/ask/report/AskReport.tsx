// An Ask answer drawn as a small report (owner feedback 12 Dec): the one-line headline, a hero figure with its
// change, the chart that explains it, two to four detail rows and follow-up chips. Every number is the server's
// (result and result.detail); the words are the app's, in the language of the screen. An answer kept before the
// extras existed has no detail and still draws its figures. Same body on the phone and the web.
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { SpeakButton } from "@/components/ts/m/redesign/SpeakButton.tsx";
import { pickLine, translate, useLang, useT } from "@/i18n/index.jsx";
import { chartMonth, money, rangeLabel, shortDate } from "@/lib/format.js";
import { Bars, Delta, Donut, GREEN, RankBar, Ring, SLICES, SplitBar } from "./charts.tsx";

// The shape is the server's InsightResult (shared/types.ts); loose here because the app's JS side never imports it.
// biome-ignore lint/suspicious/noExplicitAny: server payload
type R = Record<string, any>;
type Tr = (key: string, vars?: Record<string, string | number>) => string;
type Row = { key: string; icon: string; label: string; value: string; warn?: boolean };

const jobsOf = (n: number) => n;
/** "1 job", "2 काम": this report's own count words (the shared jobsCount keeps English "job" in Hindi). */
const jobsCount = (lang: string, n: number) =>
  translate(lang, n === 1 ? "rd.ask.n.one" : "rd.ask.n.many", { n });
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** A bucket of a trend: a day or a Monday as "Nov 27", a month as "Nov". */
function bucket(lang: string, at: string): string {
  return /^\d{4}-\d{2}$/.test(at) ? chartMonth(lang, at, "short") : shortDate(lang, at);
}
const periodName = (lang: string, p: R) =>
  pickLine(lang, {
    hi: p.label_hi,
    en: p.label_en,
    kn: p.label_kn,
    bn: p.label_bn,
    ta: p.label_ta,
  });
const noName = (t: Tr, label: string | null) =>
  label === null || label === "No name" ? t("rd.ask.noName") : label;
const rowName = (lang: string, label: string) => {
  for (const key of [`worktype.${label}`, `pay.${label}`]) {
    const word = translate(lang, key);
    if (word !== key) return word;
  }
  return label;
};

/** What the report says aloud: the headline, then each detail row as "label: value". */
export function sayText(headline: string, rows: Row[]): string {
  return [headline, ...rows.map((r) => `${r.label}: ${r.value}.`)].join(" ");
}

type Model = {
  icon: string;
  hero: { label: string; value: string; tone?: "loss" | "ok"; delta?: ReactNode } | null;
  visual: ReactNode;
  rows: Row[];
  period: string;
};

const FRAME = { display: "flex", flexDirection: "column" } as const;

function Caption({ children }: { children: ReactNode }) {
  return (
    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-muted)" }}>{children}</span>
  );
}
function Panel({ children, soft = false }: { children: ReactNode; soft?: boolean }) {
  return (
    <div
      style={{
        ...FRAME,
        gap: 10,
        padding: 12,
        borderRadius: "var(--r-in, 8px)",
        background: soft ? "var(--primary-soft)" : "var(--surface-subtle)",
        border: `1px solid ${soft ? "var(--primary-line)" : "var(--line-a)"}`,
      }}
    >
      {children}
    </div>
  );
}

function deltaOf(
  t: Tr,
  lang: string,
  now: number,
  prev: { from: string; to: string; value: number } | undefined,
  invert = false,
) {
  if (!prev || prev.value === 0) return undefined;
  const range = rangeLabel(lang, prev.from, prev.to, { year: false });
  const change = ((now - prev.value) / Math.abs(prev.value)) * 100;
  if (Math.round(change) === 0)
    return (
      <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>
        {t("rd.ask.same")} · {t("rd.ask.vs", { range })}
      </span>
    );
  return <Delta pct={change} invert={invert} suffix={t("rd.ask.vs", { range })} />;
}

/** "Who owes you": each person with how long and a bar; Remind opens their page. */
function Owed({ owed, t, lang, touch }: { owed: R[]; t: Tr; lang: string; touch: boolean }) {
  const go = useNavigate();
  const top = Math.max(1, ...owed.map((o) => o.value));
  return (
    <div data-part="bars" style={{ ...FRAME, gap: 12 }}>
      {owed.map((o) => {
        const name = noName(t, o.name);
        const age = o.days > 0 ? t("rd.ask.days", { n: o.days }) : t("rd.ask.today");
        return (
          <div key={String(o.id ?? o.name)} style={{ ...FRAME, gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                aria-hidden="true"
                style={{
                  flex: "none",
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  display: "grid",
                  placeItems: "center",
                  background: "var(--primary-soft)",
                  color: "var(--primary-text)",
                  fontWeight: 700,
                }}
              >
                {name.trim().charAt(0).toUpperCase()}
              </span>
              <span style={{ flex: 1, minWidth: 0, ...FRAME }}>
                <b
                  style={{
                    fontSize: 15,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {name}
                </b>
                <span
                  style={{
                    fontSize: 13,
                    color: o.days >= 30 ? "var(--warning-text)" : "var(--ink-muted)",
                  }}
                >
                  {jobsCount(lang, o.jobs)} · {age}
                </span>
              </span>
              <b style={{ fontSize: 17, fontVariantNumeric: "tabular-nums" }}>{money(o.value)}</b>
              {o.id !== null ? (
                <button
                  type="button"
                  aria-label={`${t("rd.ask.remind")} ${name}`}
                  onClick={() => go(`/customers/${o.id}`)}
                  style={{
                    flex: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    minHeight: touch ? 48 : 40,
                    padding: "0 12px",
                    borderRadius: 999,
                    border: "1px solid var(--primary-line)",
                    background: "var(--primary-soft)",
                    color: "var(--primary-text)",
                    fontFamily: "inherit",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Icon name="bell" size={16} strokeWidth={2} style={undefined} />
                  {t("rd.ask.remind")}
                </button>
              ) : null}
            </div>
            <RankBar pct={pct(o.value, top)} color={o.days >= 30 ? "var(--warning-text)" : GREEN} />
          </div>
        );
      })}
    </div>
  );
}

function build(result: R, t: Tr, lang: string, touch: boolean, go: (to: string) => void): Model {
  const d: R | undefined = result.detail;
  const kind = result.kind as string;
  const period = result.period
    ? rangeLabel(lang, result.period.from, result.period.to, { year: false })
    : "";
  const rows: Row[] = [];
  const jobsRow = (n: number) =>
    rows.push({
      key: "jobs",
      icon: "wrench",
      label: t("rd.ask.jobs"),
      value: jobsCount(lang, jobsOf(n)),
    });
  const owed: R[] | undefined = d?.owed;

  // who owes: from the detail, else the table's own rows
  const pendingRows: R[] | null =
    d?.focus === "pending" && owed && owed.length > 0
      ? owed
      : kind === "table" && result.measure === "pending"
        ? result.rows.map((r: R) => ({
            id: null,
            name: r.label,
            jobs: r.jobs,
            value: r.value,
            days: 0,
          }))
        : null;
  if (pendingRows) {
    const total = d?.total?.value ?? pendingRows.reduce((n, r) => n + r.value, 0);
    const jobs = d?.total?.jobs ?? pendingRows.reduce((n, r) => n + r.jobs, 0);
    const oldest = [...pendingRows].sort((a, b) => b.days - a.days)[0];
    jobsRow(jobs);
    if (oldest && oldest.days > 0)
      rows.push({
        key: "old",
        icon: "clock",
        label: t("rd.ask.oldest"),
        value: `${noName(t, oldest.name)} · ${t("rd.ask.days", { n: oldest.days })}`,
        warn: oldest.days >= 30,
      });
    return {
      icon: "wallet",
      hero: { label: t("rd.ask.m.pending"), value: money(total) },
      visual: (
        <Panel>
          <Caption>{t("rd.ask.owedTitle")}</Caption>
          <Owed owed={pendingRows} t={t} lang={lang} touch={touch} />
        </Panel>
      ),
      rows,
      period,
    };
  }

  if (kind === "figures") {
    const fig = (m: string) =>
      result.figures.find((f: R) => f.measure === m)?.value as number | null | undefined;
    const focus: string = d?.focus ?? result.figures[0]?.measure ?? "earned";
    const value = (fig(focus) ?? 0) as number;
    const loss = focus === "kept" && value < 0;
    const heroText = focus === "jobs" ? String(value) : money(value);
    let visual: ReactNode = null;
    const trend = d?.trend;
    const labelAt = (at: string) => bucket(lang, at);
    const unitKey =
      trend?.unit === "month"
        ? "rd.ask.byMonth"
        : trend?.unit === "week"
          ? "rd.ask.byWeek"
          : "rd.ask.byDay";
    const trendChart = trend ? (
      <Panel>
        <Caption>{t(unitKey)}</Caption>
        <Bars
          points={trend.points}
          best={d?.best?.at}
          label={labelAt}
          text={(v) => (focus === "jobs" ? String(v) : money(v))}
          aria={t("rd.ask.chart")}
          height={touch ? 120 : 140}
        />
      </Panel>
    ) : null;
    if (focus === "kept" && d?.parts) {
      const { revenue, cost } = d.parts;
      const margin = revenue > 0 ? Math.round(((revenue - cost) / revenue) * 100) : null;
      const job = (j: R) => (
        <button
          type="button"
          key={j.id}
          onClick={() => go(`/jobs/${j.id}`)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 14,
            minHeight: touch ? 48 : 40,
            width: "100%",
            textAlign: "start",
            background: "none",
            border: 0,
            padding: 0,
            color: "inherit",
            cursor: "pointer",
          }}
        >
          <span
            style={{
              flex: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {noName(t, j.name)}
          </span>
          <b
            style={{
              fontVariantNumeric: "tabular-nums",
              color: j.profit < 0 ? "var(--danger-text)" : "var(--success-text)",
            }}
          >
            {money(j.profit)}
          </b>
        </button>
      );
      visual = (
        <>
          <Panel>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {margin !== null ? (
                <Ring
                  pct={margin}
                  aria={`${t("rd.ask.margin")} ${margin}%`}
                  color={margin < 0 ? "var(--danger-text)" : GREEN}
                />
              ) : null}
              <div style={{ flex: 1, minWidth: 0, ...FRAME, gap: 8 }}>
                <SplitBar
                  parts={[
                    { value: cost, color: "var(--data-orange, #f97316)", label: t("rd.ask.parts") },
                    { value: Math.max(0, revenue - cost), color: GREEN, label: t("rd.ask.profit") },
                  ]}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 13,
                    color: "var(--ink-muted)",
                    flexWrap: "wrap",
                  }}
                >
                  <span>
                    {t("rd.ask.billed")} <b style={{ color: "var(--ink)" }}>{money(revenue)}</b>
                  </span>
                  <span>
                    {t("rd.ask.parts")} <b style={{ color: "var(--ink)" }}>{money(cost)}</b>
                  </span>
                </div>
              </div>
            </div>
          </Panel>
          {trendChart}
          {d.jobs?.top?.length ? (
            <Panel>
              <Caption>{t("rd.ask.bestJobs")}</Caption>
              {d.jobs.top.map(job)}
              {d.jobs.low?.length ? (
                <>
                  <Caption>{t("rd.ask.lowJobs")}</Caption>
                  {d.jobs.low.map(job)}
                </>
              ) : null}
            </Panel>
          ) : null}
        </>
      );
      rows.push({
        key: "b",
        icon: "indian-rupee",
        label: t("rd.ask.billed"),
        value: money(revenue),
      });
      rows.push({ key: "p", icon: "package", label: t("rd.ask.parts"), value: money(cost) });
      jobsRow(result.jobs);
    } else {
      visual = trendChart;
      jobsRow(result.jobs);
      if (focus !== "jobs" && focus !== "average" && result.jobs > 0 && focus === "earned")
        rows.push({
          key: "avg",
          icon: "indian-rupee",
          label: t("rd.ask.avg"),
          value: money(Math.round(value / result.jobs)),
        });
      if (d?.best) {
        const bk =
          trend?.unit === "month"
            ? "rd.ask.bestMonth"
            : trend?.unit === "week"
              ? "rd.ask.bestWeek"
              : "rd.ask.bestDay";
        rows.push({
          key: "best",
          icon: "zap",
          label: t(bk),
          value: `${labelAt(d.best.at)} · ${focus === "jobs" ? d.best.value : money(d.best.value)}`,
        });
      }
      if (focus === "earned" && d?.parts && d.parts.cost > 0)
        rows.push({
          key: "parts",
          icon: "package",
          label: t("rd.ask.parts"),
          value: money(d.parts.cost),
        });
    }
    return {
      icon: focus === "kept" ? "indian-rupee" : focus === "jobs" ? "wrench" : "chart-column",
      hero: {
        label: loss ? t("rd.ask.loss") : t(`rd.ask.m.${focus}`),
        value: loss ? money(Math.abs(value)) : heroText,
        tone: focus === "kept" ? (value < 0 ? "loss" : "ok") : undefined,
        delta: deltaOf(t, lang, value, d?.prev, focus === "spent"),
      },
      visual,
      rows: rows.slice(0, 4),
      period,
    };
  }

  if (kind === "table") {
    const measure: string = result.measure;
    const val = (r: R) => (measure === "jobs" ? r.jobs : r.value);
    const text = (v: number) => (measure === "jobs" ? jobsCount(lang, v) : money(v));
    const shown: R[] = result.rows;
    const sumShown = shown.reduce((n, r) => n + val(r), 0);
    const total = measure === "jobs" ? (d?.total?.jobs ?? sumShown) : (d?.total?.value ?? sumShown);
    const top = Math.max(1, ...shown.map((r) => Math.abs(val(r))));
    const slices = shown
      .filter((r) => val(r) > 0)
      .map((r, i) => ({ value: val(r), color: SLICES[i] ?? SLICES[5] ?? "" }));
    const rest = total - sumShown;
    if (rest > 0) slices.push({ value: rest, color: SLICES[5] ?? "" });
    const first = shown[0];
    const colour = (i: number) => SLICES[i] ?? SLICES[5];
    const donut = slices.length >= 2 && total > 0;
    rows.push({
      key: "top",
      icon: "sparkle",
      label: t("rd.ask.top"),
      value: `${rowName(lang, noName(t, first.label))} · ${pct(val(first), total)}%`,
    });
    jobsRow(d?.total?.jobs ?? shown.reduce((n, r) => n + r.jobs, 0));
    const jobsAll = d?.total?.jobs ?? shown.reduce((n, r) => n + r.jobs, 0);
    if (measure === "earned" && jobsAll > 0)
      rows.push({
        key: "avg",
        icon: "indian-rupee",
        label: t("rd.ask.avg"),
        value: money(Math.round(total / jobsAll)),
      });
    return {
      icon: "chart-column",
      hero: {
        label: t(`rd.ask.m.${measure}`),
        value: measure === "jobs" ? String(total) : money(total),
      },
      visual: (
        <Panel>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            {donut ? (
              <Donut
                slices={slices}
                aria={t("rd.ask.share")}
                center={`${pct(val(first), total)}%`}
                size={touch ? 104 : 120}
              />
            ) : null}
            <div data-part="bars" style={{ flex: "1 1 200px", minWidth: 0, ...FRAME, gap: 10 }}>
              {shown.map((r, i) => (
                <div key={`${r.label}-${r.value}-${r.jobs}`} style={{ ...FRAME, gap: 4 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8, fontSize: 14 }}>
                    {donut ? (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 3,
                          background: colour(i),
                          flex: "none",
                          alignSelf: "center",
                        }}
                      />
                    ) : null}
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontWeight: 500,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {rowName(lang, noName(t, r.label))}
                    </span>
                    <b style={{ fontVariantNumeric: "tabular-nums" }}>{text(val(r))}</b>
                    <span
                      style={{
                        width: 36,
                        textAlign: "right",
                        color: "var(--ink-muted)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {pct(val(r), total)}%
                    </span>
                  </div>
                  <RankBar
                    pct={(Math.abs(val(r)) / top) * 100}
                    color={donut ? colour(i) : GREEN}
                    height={7}
                  />
                </div>
              ))}
              {rest > 0 ? (
                <div style={{ display: "flex", gap: 8, fontSize: 13, color: "var(--ink-muted)" }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      background: SLICES[5],
                      alignSelf: "center",
                    }}
                  />
                  <span style={{ flex: 1 }}>{t("rd.ask.others")}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{pct(rest, total)}%</span>
                </div>
              ) : null}
            </div>
          </div>
        </Panel>
      ),
      rows: rows.slice(0, 4),
      period,
    };
  }

  if (kind === "series") {
    const measure: string = result.measures[0];
    const points = result.rows.map((r: R) => ({ at: r.label as string, value: r.values[0] ?? 0 }));
    const second = result.measures[1] ? result.rows.map((r: R) => r.values[1] ?? 0) : undefined;
    const text = (v: number) => (measure === "jobs" ? String(v) : money(v));
    const sum = points.reduce((n: number, p: R) => n + p.value, 0);
    const best = points.reduce((x: R, y: R) => (y.value > x.value ? y : x), points[0]);
    const unitKey = result.unit === "month" ? "rd.ask.byMonth" : "rd.ask.byWeek";
    const bk = result.unit === "month" ? "rd.ask.bestMonth" : "rd.ask.bestWeek";
    const firstV = points[0]?.value ?? 0;
    const lastV = points[points.length - 1]?.value ?? 0;
    const change = firstV !== 0 ? ((lastV - firstV) / Math.abs(firstV)) * 100 : null;
    rows.push({
      key: "best",
      icon: "zap",
      label: t(bk),
      value: `${bucket(lang, best.at)} · ${text(best.value)}`,
    });
    if (change !== null)
      rows.push({
        key: "chg",
        icon: "chart-column",
        label: t("rd.ask.change"),
        value: `${change >= 0 ? "+" : "-"}${Math.abs(Math.round(change))}%`,
      });
    return {
      icon: "chart-column",
      hero: {
        label: `${t("rd.ask.total")} · ${t(`rd.ask.m.${measure}`)}`,
        value: measure === "jobs" ? String(sum) : money(sum),
      },
      visual: (
        <Panel>
          <Caption>{t(unitKey)}</Caption>
          {second ? (
            <div style={{ display: "flex", gap: 14, fontSize: 13, color: "var(--ink-muted)" }}>
              {result.measures.slice(0, 2).map((m: string, i: number) => (
                <span key={m} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      background: i === 0 ? GREEN : "var(--data-orange, #f97316)",
                    }}
                  />
                  {t(`rd.ask.m.${m}`)}
                </span>
              ))}
            </div>
          ) : null}
          <Bars
            points={points}
            second={second}
            best={second ? undefined : best.at}
            label={(a) => bucket(lang, a)}
            text={text}
            aria={t("rd.ask.chart")}
            height={touch ? 130 : 150}
          />
        </Panel>
      ),
      rows,
      period,
    };
  }

  // compare
  const measure: string = result.measure;
  const text = (v: number) => (measure === "jobs" ? String(v) : money(v));
  const now = result.now.value as number;
  const before = result.before.value as number;
  const top = Math.max(1, Math.abs(now), Math.abs(before));
  const side = (s: R, strong: boolean) => (
    <div key={strong ? "now" : "before"} style={{ ...FRAME, gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
        <span style={{ fontWeight: strong ? 600 : 500 }}>{periodName(lang, s.period)}</span>
        <b style={{ fontVariantNumeric: "tabular-nums" }}>{text(s.value)}</b>
      </div>
      <RankBar
        pct={(Math.abs(s.value) / top) * 100}
        color={strong ? GREEN : "var(--primary-pale, #9fd0bd)"}
        height={12}
      />
    </div>
  );
  const diff = now - before;
  rows.push({
    key: "diff",
    icon: "chart-column",
    label: t("rd.ask.diff"),
    value: `${diff >= 0 ? "+" : "-"}${text(Math.abs(diff))}`,
  });
  return {
    icon: "chart-column",
    hero: {
      label: periodName(lang, result.now.period),
      value: text(now),
      delta:
        before !== 0 ? (
          <Delta
            pct={((now - before) / Math.abs(before)) * 100}
            invert={measure === "spent"}
            suffix={t("rd.ask.vs", { range: periodName(lang, result.before.period) })}
          />
        ) : undefined,
    },
    visual: (
      <Panel>
        {side(result.now, true)}
        {side(result.before, false)}
      </Panel>
    ),
    rows,
    period: "",
  };
}

const FOLLOWUPS = new Set([
  "earned_this",
  "owed",
  "profit_this",
  "customers",
  "by_type",
  "compare",
]);

/**
 * @param props.message the chat message (reply line and result)
 * @param props.onAsk asks a question again (the follow-up chips); null hides the chips
 * @param props.touch the phone: bigger tap targets and a shorter chart
 */
export function AskReport({
  message,
  onAsk,
  busy = false,
  touch = false,
}: {
  message: R;
  onAsk: ((q: string) => void) | null;
  busy?: boolean;
  touch?: boolean;
}) {
  const { lang } = useLang();
  const t = useT() as Tr;
  const go = useNavigate();
  const result: R = message.result;
  const headline = pickLine(lang, message.reply) || message.text;
  const m = build(result, t, lang, touch, go);
  const follow: string[] = (result.detail?.followups ?? []).filter((id: string) =>
    FOLLOWUPS.has(id),
  );
  const say = sayText(headline, [
    ...(m.hero ? [{ key: "hero", icon: "", label: m.hero.label, value: m.hero.value }] : []),
    ...m.rows,
  ]);
  const heroColor = m.hero?.tone === "loss" ? "var(--danger-text)" : "var(--ink)";
  return (
    <div
      data-part="answer"
      data-result={result.kind}
      style={{
        ...FRAME,
        gap: 12,
        padding: touch ? 14 : 16,
        borderRadius: touch ? 22 : 24,
        background: "var(--card, var(--surface))",
        border: "1px solid var(--line-a)",
        boxShadow: "var(--shadow-sm)",
        maxWidth: touch ? "100%" : 760,
        minWidth: 0,
        // the card's inner blocks use radius = outer radius - padding
        ["--r-in" as string]: "8px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span
          aria-hidden="true"
          style={{
            flex: "none",
            width: 36,
            height: 36,
            borderRadius: 12,
            display: "grid",
            placeItems: "center",
            background: "var(--primary-soft)",
            color: "var(--primary-text)",
          }}
        >
          <Icon name={m.icon} size={20} strokeWidth={1.75} style={undefined} />
        </span>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
            color: "var(--ink-muted)",
          }}
        >
          <Icon
            name="calendar"
            size={14}
            stroke="var(--ink-muted)"
            strokeWidth={1.75}
            style={undefined}
          />
          <span
            data-part="period"
            style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            {m.period || periodName(lang, result.now?.period ?? {})}
          </span>
        </span>
        <SpeakButton text={say} label={t("rd.ask.listen")} size={40} compact />
      </div>
      <p style={{ margin: 0, fontSize: touch ? 17 : 16, fontWeight: 500, lineHeight: 1.45 }}>
        {headline}
      </p>
      {m.hero ? (
        <div
          data-part="figures"
          style={{
            ...FRAME,
            gap: 6,
            padding: 14,
            borderRadius: "var(--r-in, 8px)",
            background: "var(--primary-soft)",
            border: "1px solid var(--primary-line)",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--primary-text)" }}>
            {m.hero.label}
          </span>
          <b
            style={{
              fontSize: touch ? 38 : 44,
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
              fontVariantNumeric: "tabular-nums",
              color: heroColor,
            }}
          >
            {m.hero.value}
          </b>
          {m.hero.delta ?? null}
        </div>
      ) : null}
      {m.visual}
      {m.rows.length > 0 ? (
        <div style={{ ...FRAME }}>
          {m.rows.map((r, i) => (
            <div
              key={r.key}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: 44,
                borderTop: i === 0 ? "0" : "1px solid var(--line-a)",
                fontSize: 14,
              }}
            >
              <Icon
                name={r.icon}
                size={18}
                stroke={r.warn ? "var(--warning-text)" : "var(--primary-text)"}
                strokeWidth={1.75}
                style={undefined}
              />
              <span style={{ flex: 1, minWidth: 0, color: "var(--ink-muted)" }}>{r.label}</span>
              <b
                style={{
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                  color: r.warn ? "var(--warning-text)" : "var(--ink)",
                }}
              >
                {r.value}
              </b>
            </div>
          ))}
        </div>
      ) : null}
      {onAsk && follow.length > 0 ? (
        <div data-part="followups" style={{ ...FRAME, gap: 8 }}>
          <Caption>{t("rd.ask.then")}</Caption>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {follow.map((id) => (
              <button
                key={id}
                type="button"
                disabled={busy}
                onClick={() => onAsk(t(`rd.ask.fuq.${id}`))}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  minHeight: 44,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: "1px solid var(--primary-line)",
                  background: "var(--card, var(--surface))",
                  color: "var(--primary-text)",
                  fontFamily: "inherit",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: busy ? "default" : "pointer",
                }}
              >
                <Icon name="sparkle" size={16} strokeWidth={1.9} style={undefined} />
                {t(`rd.ask.fu.${id}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
