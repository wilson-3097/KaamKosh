import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import type { StatusKind } from "@/components/ts/m/redesign/index.ts";
import {
  EmptyHint,
  SectionHead,
  SpeakButton,
  StatusIcon,
} from "@/components/ts/m/redesign/index.ts";
import { TONE } from "@/components/ts/tokens.js";
import { isOwed, owedOf } from "@/data/derive.js";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { type Job, type Need, needsOf, type SoloHome } from "./soloShared.tsx";

const CARD: CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  padding: "var(--pad-card)",
  display: "grid",
  gap: 8,
  minWidth: 0,
  color: "var(--ink)",
  textDecoration: "none",
  textAlign: "left",
};
const SMALL: CSSProperties = { fontSize: 12, color: "var(--muted)", overflowWrap: "anywhere" };
const NAME: CSSProperties = {
  fontSize: 15,
  fontWeight: 700,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  display: "block",
};
const FADE =
  "linear-gradient(to right, transparent, #000 18px, #000 calc(100% - 28px), transparent)";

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
  tone: keyof typeof TONE;
  label: string;
  value: string;
}) {
  return (
    <Link to={to} style={CARD}>
      <span
        aria-hidden="true"
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          display: "grid",
          placeItems: "center",
          background: TONE[tone].soft,
          color: TONE[tone].text,
        }}
      >
        <Icon name={icon} size={18} strokeWidth={2} style={undefined} />
      </span>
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

/** Three small tiles: to collect, earned and profit this month, and one button that reads them aloud. */
export function StatTiles({ home }: { home: SoloHome }) {
  const t = useT();
  const { total, month } = home;
  const earned = month ? month.earned.value : null;
  const profit = month ? month.earned.value - month.spent.value : null;
  const say = (n: number | null | undefined) =>
    typeof n === "number" && Number.isFinite(n) ? money(n) : t("rd.home.noData", undefined);
  return (
    <section data-part="stats" aria-label={t("rd.home.stats", undefined)}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        <Stat
          to="/jobs?payment=due&sort=due_high"
          icon="wallet"
          tone="warning"
          label={t("rd.home.collect", undefined)}
          value={fig(total)}
        />
        <Stat
          to="/hisaab"
          icon="coin"
          tone="info"
          label={t("rd.home.earned", undefined)}
          value={fig(earned)}
        />
        <Stat
          to="/hisaab"
          icon="chart-column"
          tone="success"
          label={t("rd.home.profit", undefined)}
          value={fig(profit)}
        />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
        <SpeakButton
          size={40}
          label={t("rd.home.stats", undefined)}
          text={t("rd.home.speakStats", {
            collect: say(total),
            earned: say(earned),
            profit: say(profit),
          })}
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
  const look: Record<Need["kind"], { icon: StatusKind; sub: string; label: string }> = {
    owed: {
      icon: "owed",
      sub: t("rd.home.owes", { amount: fig(owedOf(job)) }),
      label: t("rd.home.kind.owed", undefined),
    },
    nobill: {
      icon: "nobill",
      sub: t("rd.home.noBill", undefined),
      label: t("rd.home.kind.nobill", undefined),
    },
    loss: {
      icon: "loss",
      sub: t("rd.home.loss", { amount: fig(Math.abs(job.profit ?? 0)) }),
      label: t("rd.home.kind.loss", undefined),
    },
  };
  const { icon, sub, label } = look[kind];
  return (
    <div data-need={job.id} data-kind={kind} style={{ ...CARD, flex: "none", width: 136, gap: 10 }}>
      <Link
        to={`/jobs/${job.id}`}
        style={{ display: "grid", gap: 10, color: "inherit", textDecoration: "none", minWidth: 0 }}
      >
        <StatusIcon kind={icon} size={44} label={label} />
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
          {t(kind === "nobill" ? "rd.home.addBill" : "rd.home.openJob", undefined)}
        </Link>
      )}
    </div>
  );
}

/** "Needs you": a sideways row of small cards with an edge fade, one action each; "All paid up" when there are none. */
export function NeedsRow({ home, onRemind }: { home: SoloHome; onRemind: (id: number) => void }) {
  const t = useT();
  const { lang } = useLang();
  const needs = needsOf(home.jobs);
  const list = needs.map((n) => who(lang, n.job)).join(", ");
  return (
    <section data-part="needs">
      <SectionHead
        title={t("rd.home.needs", undefined)}
        speakText={
          needs.length
            ? t("rd.home.speakNeeds", { n: needs.length, list })
            : t("rd.home.allPaid", undefined)
        }
      />
      <div style={{ height: 10 }} />
      {needs.length === 0 ? (
        <EmptyHint
          icon={<Icon name="check" size={22} strokeWidth={2} style={undefined} />}
          title={t("rd.home.allPaid", undefined)}
          hint={t("rd.home.allPaidHint", undefined)}
          sayPhrase={t("rd.home.allPaidSay", undefined)}
        />
      ) : (
        <div
          style={{
            display: "flex",
            gap: 10,
            overflowX: "auto",
            margin: "0 -16px",
            padding: "2px 16px",
            scrollbarWidth: "none",
            WebkitMaskImage: FADE,
            maskImage: FADE,
          }}
        >
          {needs.map((n) => (
            <NeedCard key={n.job.id} need={n} onRemind={onRemind} />
          ))}
        </div>
      )}
    </section>
  );
}

/** "Today": the open jobs as a two-column grid of small cards, each with a thin paid meter. */
export function TodayGrid({ home, action }: { home: SoloHome; action: ReactNode }) {
  const t = useT();
  const { lang } = useLang();
  const jobs = home.open;
  const list = jobs.map((j) => who(lang, j)).join(", ");
  return (
    <section data-part="today">
      <SectionHead
        title={t("rd.home.today", undefined)}
        speakText={
          jobs.length
            ? t("rd.home.speakToday", { n: home.openCount, list })
            : t("rd.home.noToday", undefined)
        }
      />
      <div style={{ display: "flex", justifyContent: "flex-end", margin: "-4px 0 6px" }}>
        {action}
      </div>
      {jobs.length === 0 ? (
        <EmptyHint
          icon={<Icon name="clock" size={22} strokeWidth={2} style={undefined} />}
          title={t("rd.home.noToday", undefined)}
          hint={t("rd.home.noTodayHint", undefined)}
          sayPhrase={t("rd.home.noTodaySay", undefined)}
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {jobs.map((job) => {
            const owing = isOwed(job);
            const kind: StatusKind = owing ? "owed" : job.total > 0 ? "open" : "nobill";
            const state = t(`rd.home.kind.${kind}`, undefined);
            const share =
              job.total > 0 ? Math.min(100, Math.round(((job.paid ?? 0) * 100) / job.total)) : 0;
            return (
              <Link key={job.id} to={`/jobs/${job.id}`} data-job={job.id} style={CARD}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <StatusIcon kind={kind} size={36} label={state} />
                  <b style={NAME}>{who(lang, job)}</b>
                </div>
                <small style={SMALL}>{state}</small>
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
                      background: "var(--primary)",
                    }}
                  />
                </div>
              </Link>
            );
          })}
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
