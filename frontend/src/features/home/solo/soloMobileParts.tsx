import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { EmptyHint } from "@/components/ts/m/redesign/index.ts";
import { ScrollRow } from "@/components/ts/ScrollRow.tsx";
import { isOwed, owedOf } from "@/data/derive.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { useTween } from "@/lib/motion.ts";
import { type Job, type Need, needsOf, type SoloHome } from "./soloShared.tsx";

const CARD: CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  padding: "var(--pad-card)",
  display: "grid",
  gap: 8,
  boxSizing: "border-box",
  minWidth: 0,
  color: "var(--ink)",
  textDecoration: "none",
  textAlign: "left",
};
/** The mockup's soft chip colours: warning, neem green and ok green. */
const TONES = {
  warn: { background: "var(--warn-soft)", color: "var(--warn)" },
  neem: { background: "var(--neem-soft)", color: "var(--neem)" },
  ok: { background: "var(--ok-soft)", color: "var(--ok)" },
} as const;
type Tone = keyof typeof TONES;

function Chip({ icon, tone, size }: { icon: string; tone: Tone; size: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: "var(--r-card-inner)",
        display: "grid",
        placeItems: "center",
        flex: "none",
        ...TONES[tone],
      }}
    >
      <Icon name={icon} size={20} strokeWidth={2} style={undefined} />
    </span>
  );
}

const H3: CSSProperties = { margin: 0, fontSize: 17, fontWeight: 700 };

const SMALL: CSSProperties = { fontSize: 12, color: "var(--muted)", overflowWrap: "anywhere" };
const ONE_LINE: CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};
const NAME: CSSProperties = {
  fontSize: 15,
  fontWeight: 700,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  display: "block",
};
/** A figure for a tile: the money, or a dash when there is no number to show (never NaN). */
const fig = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) ? money(n) : "–";

function Stat({
  to,
  icon,
  tone,
  label,
  value,
}: {
  to: string;
  icon: string;
  tone: Tone;
  label: string;
  value: string;
}) {
  return (
    <Link to={to} style={CARD}>
      <Chip icon={icon} tone={tone} size={36} />
      <span>
        <small style={SMALL}>{label}</small>
        <b
          style={{
            display: "block",
            fontSize: 20,
            letterSpacing: "-0.02em",
            fontVariantNumeric: "tabular-nums",
            overflowWrap: "anywhere",
          }}
        >
          {value}
        </b>
      </span>
    </Link>
  );
}

/** Three small tiles: to collect, earned this month and open jobs. */
export function StatTiles({ home }: { home: SoloHome }) {
  const t = useT();
  const { total, month, openCount } = home;
  const earned = month ? month.earned.value : null;
  const rolled = useTween(total ?? 0);
  return (
    <section data-part="stats" aria-label={t("rd.home.stats", undefined)}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        <Stat
          to="/jobs?payment=due&sort=due_high"
          icon="wallet"
          tone="warn"
          label={t("rd.home.collect", undefined)}
          value={fig(typeof total === "number" ? rolled : total)}
        />
        <Stat
          to="/hisaab"
          icon="coin"
          tone="neem"
          label={t("rd.home.earned", undefined)}
          value={fig(earned)}
        />
        <Stat
          to="/jobs"
          icon="list"
          tone="ok"
          label={t("rd.home.openJobs", undefined)}
          value={String(openCount)}
        />
      </div>
    </section>
  );
}

const ACTION: CSSProperties = {
  minHeight: 48,
  borderRadius: "calc(var(--r-card) - var(--pad-card) + 8px)",
  display: "grid",
  placeItems: "center",
  fontWeight: 700,
  fontSize: 13,
  border: "none",
  textDecoration: "none",
  cursor: "pointer",
};

const who = (lang: string, job: Job) =>
  pickField(lang, job, "customer") || pickLine(lang, job.work);

function NeedCard({ need, onRemind }: { need: Need; onRemind: (id: number) => void }) {
  const t = useT();
  const { lang } = useLang();
  const { job, kind } = need;
  const name = who(lang, job);
  const look = {
    owed: { icon: "bell", tone: "warn", sub: t("rd.home.owes", { amount: fig(owedOf(job)) }) },
    nobill: { icon: "file-text", tone: "neem", sub: t("rd.home.noBill", undefined) },
  } as const;
  const { icon, tone, sub } = look[kind];
  return (
    <div
      data-need={job.id}
      data-kind={kind}
      style={{ ...CARD, flex: "none", width: 136, gap: 10, scrollSnapAlign: "start" }}
    >
      <Link
        to={`/jobs/${job.id}`}
        style={{ display: "grid", gap: 10, color: "inherit", textDecoration: "none", minWidth: 0 }}
      >
        <Chip icon={icon} tone={tone} size={40} />
        <span style={{ minWidth: 0 }}>
          <b style={NAME}>{name}</b>
          <small style={SMALL}>{sub}</small>
        </span>
      </Link>
      {kind === "owed" ? (
        <button
          type="button"
          onClick={() => onRemind(job.id)}
          style={{ ...ACTION, background: "var(--ink)", color: "#fff" }}
        >
          {t("rd.home.remind", undefined)}
        </button>
      ) : (
        <Link
          to={`/jobs/${job.id}`}
          style={{ ...ACTION, background: "var(--paper)", color: "var(--ink)" }}
        >
          {t("rd.home.addBill", undefined)}
        </Link>
      )}
    </div>
  );
}

/** "Needs you": a sideways row of small cards with an edge fade, one action each; "All paid up" when there are none. */
export function NeedsRow({ home, onRemind }: { home: SoloHome; onRemind: (id: number) => void }) {
  const t = useT();
  const needs = needsOf(home.jobs);
  return (
    <section data-part="needs">
      <h2 style={H3}>{t("rd.home.needs", undefined)}</h2>
      <div style={{ height: 10 }} />
      {needs.length === 0 ? (
        <EmptyHint
          icon={<Icon name="check" size={22} strokeWidth={2} style={undefined} />}
          title={t("rd.home.allPaid", undefined)}
          hint={t("rd.home.allPaidHint", undefined)}
          sayPhrase={t("rd.home.allPaidSay", undefined)}
        />
      ) : (
        <ScrollRow
          label={t("rd.home.needs", undefined)}
          padY={2}
          style={{ margin: "0 -18px", padding: "2px 18px", scrollPaddingInline: 18 }}
        >
          {needs.map((n) => (
            <NeedCard key={n.job.id} need={n} onRemind={onRemind} />
          ))}
        </ScrollRow>
      )}
    </section>
  );
}

/** "Today": the open jobs as a two-column grid of small cards (name, state chip, work, thin paid meter) and a dashed "New job" tile. */
export function TodayGrid({ home }: { home: SoloHome }) {
  const t = useT();
  const { lang } = useLang();
  const { startListening } = useVoice() as { startListening: () => void };
  const jobs = home.open;
  return (
    <section data-part="today">
      <h2 style={H3}>{t("rd.home.today", undefined)}</h2>
      <div style={{ height: 10 }} />
      {jobs.length === 0 ? (
        <EmptyHint
          icon={<Icon name="clock" size={22} strokeWidth={2} style={undefined} />}
          title={t("rd.home.noToday", undefined)}
          hint={t("rd.home.noTodayHint", undefined)}
          sayPhrase={t("rd.home.noTodaySay", undefined)}
        />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 10,
            alignContent: "start",
          }}
        >
          {jobs.map((job) => {
            const owing = isOwed(job);
            const settled = job.total > 0 && (job.paid ?? 0) >= job.total;
            const badge = owing
              ? { text: t("pay.pending", undefined), tone: "warn" as Tone }
              : settled
                ? { text: t("pay.paid", undefined), tone: "ok" as Tone }
                : job.total > 0
                  ? { text: t("rd.home.openJob", undefined), tone: "neem" as Tone }
                  : { text: t("rd.home.kind.nobill", undefined), tone: "neem" as Tone };
            const share =
              job.total > 0 ? Math.min(100, Math.round(((job.paid ?? 0) * 100) / job.total)) : 0;
            return (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                data-job={job.id}
                style={{ ...CARD, minHeight: 96, alignContent: "start" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <b style={{ ...NAME, flex: 1, minWidth: 0 }}>{who(lang, job)}</b>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 24,
                      padding: "0 9px",
                      borderRadius: 12,
                      fontSize: 11,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      ...TONES[badge.tone],
                    }}
                  >
                    {badge.text}
                  </span>
                </div>
                <small style={{ ...SMALL, ...ONE_LINE }}>{pickLine(lang, job.work)}</small>
                <div
                  aria-hidden="true"
                  style={{
                    height: 6,
                    borderRadius: 3,
                    background: "oklch(0.25 0.01 180 / 0.09)",
                    overflow: "hidden",
                  }}
                >
                  <i
                    style={{
                      display: "block",
                      height: "100%",
                      width: `${share}%`,
                      background: "var(--neem-fill)",
                    }}
                  />
                </div>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => startListening()}
            style={{
              ...CARD,
              minHeight: 96,
              background: "none",
              border: "1.5px dashed oklch(0.25 0.01 180 / 0.22)",
              justifyItems: "center",
              alignContent: "center",
              color: "var(--neem)",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              font: "inherit",
            }}
          >
            <Icon name="plus" size={20} strokeWidth={2.25} style={undefined} />
            {t("r3.home.newJob", undefined)}
          </button>
        </div>
      )}
    </section>
  );
}

/** A brand-new account: no jobs at all. */
export function FirstRun() {
  const t = useT();
  return (
    <EmptyHint
      icon={<Icon name="mic" size={22} strokeWidth={2} style={undefined} />}
      title={t("rd.home.firstTitle", undefined)}
      hint={t("rd.home.firstHint", undefined)}
      sayPhrase={t("rd.home.firstSay", undefined)}
    />
  );
}
