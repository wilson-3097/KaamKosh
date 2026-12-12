import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { owedOf } from "@/data/derive.js";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, monthDay } from "@/lib/format.js";
import { Count } from "../Count.tsx";
import { SoloHero, type SoloHome } from "./soloShared.tsx";

const TILE: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  minWidth: 0,
  padding: "14px 16px",
  borderRadius: "var(--r-m)",
  background: "var(--card)",
  boxShadow: "var(--sh-2)",
  color: "var(--ink)",
  textDecoration: "none",
};
const LABEL: CSSProperties = { fontSize: "var(--t13)", color: "var(--muted)" };
const FIG: CSSProperties = {
  fontFamily: "var(--font-display)",
  fontWeight: 700,
  fontSize: "var(--t26)",
  letterSpacing: "-0.03em",
  lineHeight: 1.1,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};
const SUB: CSSProperties = {
  fontSize: "var(--t12)",
  color: "var(--muted)",
  overflowWrap: "anywhere",
};

function Tile({
  to,
  i,
  span,
  label,
  sub,
  children,
}: {
  to: string;
  i: number;
  span?: number;
  label: string;
  sub?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="rise"
      style={{ ...TILE, ["--i" as string]: i, gridColumn: span ? `span ${span}` : undefined }}
    >
      <span style={LABEL}>{label}</span>
      {children}
      {sub ? <span style={SUB}>{sub}</span> : null}
    </Link>
  );
}

function Key({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <i style={{ width: 8, height: 8, borderRadius: 2, background: color }} />
      {children}
    </span>
  );
}

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part * 100) / whole) : null);

/** Six months, billed-in (earned) and kept (profit) as paired bars. */
function Trend({ months }: { months: { earned: number; spent: number }[] }) {
  const top = Math.max(...months.map((m) => m.earned), 1);
  const w = 100 / months.length;
  return (
    <svg
      viewBox="0 0 100 36"
      width="100%"
      height={56}
      style={{ maxWidth: 420 }}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {months.map((m, k) => {
        const e = (m.earned / top) * 34;
        const p = (Math.max(m.earned - m.spent, 0) / top) * 34;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed six slots, oldest first
          <g key={k}>
            <rect
              x={k * w + w * 0.12}
              y={35 - e}
              width={w * 0.34}
              height={e}
              rx={1}
              fill="var(--field)"
            />
            <rect
              x={k * w + w * 0.52}
              y={35 - p}
              width={w * 0.34}
              height={p}
              rx={1}
              fill="var(--ink)"
            />
          </g>
        );
      })}
    </svg>
  );
}

/** The solo Home's top: owed money hero plus tiles for the month, the next job to chase and the trend. */
export function SoloTiles({ home, columns }: { home: SoloHome; columns: string }) {
  const t = useT();
  const { lang } = useLang();
  const { month, oldest, openCount } = home;
  const earned = month?.earned.value ?? 0;
  const spent = month?.spent.value ?? 0;
  const kept = earned - spent;
  const keptPct = pct(kept, earned);
  const spentPct = pct(spent, earned);
  const months = month?.months ?? [];
  // A bar chart of one month says nothing: wait for a second month with money.
  const showTrend = months.filter((m) => m.earned > 0).length >= 2;
  const owedHref = "/jobs?payment=due&sort=due_high";
  return (
    <div data-part="tiles" style={{ display: "grid", gap: 10, gridTemplateColumns: columns }}>
      <Link
        to={owedHref}
        className="rise"
        style={{ gridColumn: "span 2", textDecoration: "none", display: "block", minWidth: 0 }}
      >
        <SoloHero home={home} />
      </Link>
      {oldest ? (
        <Tile
          to={`/jobs/${oldest.id}`}
          i={1}
          span={2}
          label={t("r3.home.tile.chase", undefined)}
          sub={t("r3.home.tile.chaseSub", {
            work: pickLine(lang, oldest.work),
            date: monthDay(lang, oldest.completed_at ?? oldest.created_at),
          })}
        >
          <b style={FIG}>
            {pickField(lang, oldest, "customer") || t("r3.home.tile.chase", undefined)}
          </b>
          <b style={{ fontSize: "var(--t20)", fontVariantNumeric: "tabular-nums" }}>
            {money(owedOf(oldest))}
          </b>
        </Tile>
      ) : (
        <Tile to="/jobs" i={1} span={2} label={t("r3.home.tile.chase", undefined)}>
          <b style={{ ...FIG, fontSize: "var(--t20)" }}>{t("r3.home.tile.chaseNone", undefined)}</b>
        </Tile>
      )}
      <Tile to="/jobs" i={2} label={t("r3.home.openJobs", undefined)}>
        <b style={FIG}>
          <Count value={openCount} id="home:solo-open" />
        </b>
      </Tile>
      {month ? (
        <>
          <Tile
            to="/hisaab"
            i={3}
            label={t("r3.home.tile.collected", undefined)}
            sub={
              month.earned.last_month > 0
                ? t("r3.home.tile.lastMonth", { amount: money(month.earned.last_month) })
                : undefined
            }
          >
            <b style={FIG}>
              <Count value={earned} id="home:solo-collected" format={money} />
            </b>
          </Tile>
          <Tile
            to="/hisaab"
            i={4}
            label={t("r3.home.tile.profit", undefined)}
            sub={keptPct === null ? undefined : t("r3.home.tile.ofCollected", { pct: keptPct })}
          >
            <b style={FIG}>
              <Count value={kept} id="home:solo-kept" format={money} />
            </b>
          </Tile>
          <Tile
            to="/hisaab"
            i={5}
            label={t("r3.home.tile.parts", undefined)}
            sub={spentPct === null ? undefined : t("r3.home.tile.ofCollected", { pct: spentPct })}
          >
            <b style={FIG}>
              <Count value={spent} id="home:solo-spent" format={money} />
            </b>
          </Tile>
          {showTrend ? (
            <Tile to="/hisaab" i={6} span={2} label={t("r3.home.tile.trend", undefined)}>
              <Trend months={months} />
              <span style={{ ...SUB, display: "flex", gap: 14, flexWrap: "wrap" }}>
                <Key color="var(--field)">{t("r3.home.tile.collected", undefined)}</Key>
                <Key color="var(--ink)">{t("r3.home.tile.profit", undefined)}</Key>
              </span>
            </Tile>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
