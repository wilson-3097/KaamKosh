import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import type { JobSummary } from "@/api/types.js";
import { isOwed, owedOf } from "@/data/derive.js";
import { useBrief, useHisaab, useJobs } from "@/data/queries.js";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { jobsCount, money, monthDay, weekdayDateShort } from "@/lib/format.js";
import { Count } from "../Count.tsx";
import { useOwed } from "../gapShared.js";

// The client's typedef lacks `profit` (total - cost; null when no cost is known), which the API sends.
export type Job = JobSummary & { profit?: number | null };

/** The month's accounts the tiles read (a part of the Hisaab the API returns). */
export type MonthFigures = {
  earned: { value: number; last_month: number };
  spent: { value: number };
  months: { month: string; earned: number; spent: number }[];
};

const MAX_SLIPS = 6;

/** What a solo worker's Home reads: the owed money (the server's total), the open jobs and the month's earnings. */
export function useSoloHome() {
  const owed = useOwed();
  const all = useJobs();
  const month = useHisaab(undefined);
  const brief = useBrief();
  const jobs = (all.data?.jobs ?? []) as Job[];
  // Open: not finished, or finished and still owed.
  const open = jobs.filter((job) => job.status !== "completed" || isOwed(job));
  const owing = jobs.filter(isOwed);
  const billed = jobs.reduce((sum, j) => sum + (j.total ?? 0), 0);
  const paid = jobs.reduce((sum, j) => sum + Math.min(j.paid ?? 0, j.total ?? 0), 0);
  return {
    loaded: Boolean(all.data) && owed.total !== null,
    failed: (all.isError && !all.data) || (brief.isError && !brief.data),
    error: all.error ?? brief.error,
    retry: () => {
      all.refetch();
      owed.retry();
    },
    total: owed.total as number | null,
    count: owed.count as number,
    // Oldest by id (ids rise with creation); the list is sorted by latest activity, not by when it was logged.
    oldest: owing.reduce<Job | null>((a, b) => (a && a.id < b.id ? a : b), null),
    jobs,
    open: open.slice(0, MAX_SLIPS),
    openCount: open.length,
    // The share of what is billed that is paid, from the jobs held here.
    paidShare: billed > 0 ? Math.round((paid * 100) / billed) : 0,
    month: (month.data ?? null) as MonthFigures | null,
  };
}

export type SoloHome = ReturnType<typeof useSoloHome>;

export type Need = { job: Job; kind: "owed" | "nobill" | "loss" };
const MAX_NEEDS = 8;

/** What needs the worker: jobs owing money (oldest first), open jobs with no bill, finished jobs at a loss; a job once. */
export function needsOf(jobs: Job[]): Need[] {
  const owed = jobs.filter(isOwed).sort((a, b) => a.id - b.id);
  const rest = jobs.filter((j) => !isOwed(j));
  const noBill = (j: Job) => j.status !== "completed" && !(j.total > 0);
  const list: Need[] = [
    ...owed.map((job) => ({ job, kind: "owed" as const })),
    ...rest.filter(noBill).map((job) => ({ job, kind: "nobill" as const })),
    ...rest
      .filter((j) => !noBill(j) && j.profit != null && j.profit < 0)
      .map((job) => ({ job, kind: "loss" as const })),
  ];
  return list.slice(0, MAX_NEEDS);
}

const HERO: CSSProperties = {
  position: "relative",
  overflow: "hidden",
  padding: "20px 20px 18px",
  borderRadius: "var(--r-m)",
  background: "var(--field)",
  color: "var(--field-ink)",
};
const FIG: CSSProperties = {
  margin: "8px 0 4px",
  fontFamily: "var(--font-display)",
  fontWeight: 700,
  fontSize: "var(--t48)",
  letterSpacing: "-0.04em",
  lineHeight: 1.05,
  fontVariantNumeric: "tabular-nums",
};
const BAR: CSSProperties = {
  height: 6,
  borderRadius: 9,
  background: "var(--field-chip)",
  marginTop: 14,
  overflow: "hidden",
};

/** The money still to collect, on --field with --field-ink text; the figure counts up once per session. */
export function SoloHero({ home }: { home: SoloHome }) {
  const t = useT();
  const { lang } = useLang();
  const { total, count, oldest, paidShare } = home;
  const who = oldest ? pickField(lang, oldest, "customer") : "";
  const date = oldest ? monthDay(lang, oldest.completed_at ?? oldest.created_at) : "";
  const jobs = jobsCount(lang, count);
  return (
    <section data-part="hero" style={HERO} aria-label={t("r3.home.stillToCollect", undefined)}>
      <div style={{ fontSize: "var(--t13)" }}>{t("r3.home.stillToCollect", undefined)}</div>
      <div style={FIG}>
        <Count value={total ?? 0} id="home:solo-owed" format={money} />
      </div>
      <div style={{ fontSize: "var(--t15)" }}>
        {count === 0
          ? t("r3.home.nothingOwed", undefined)
          : who
            ? t("r3.home.oldestOf", { jobs, who, date })
            : t("r3.home.oldestNoName", { jobs, date })}
      </div>
      <div style={BAR} aria-hidden="true">
        <i
          style={{
            display: "block",
            height: "100%",
            width: `${paidShare}%`,
            background: "var(--field-ink)",
            borderRadius: 9,
          }}
        />
      </div>
    </section>
  );
}

const SLIP: CSSProperties = {
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "2px 18px",
  alignItems: "center",
  padding: "14px 16px 14px 20px",
  borderRadius: "var(--r-s)",
  background: "var(--card)",
  boxShadow: "var(--sh-raise)",
  color: "var(--ink)",
  textDecoration: "none",
};

/** An open job as a slip: tint in its payment colour, customer, work, number and date, and what is left. */
export function Slip({ job }: { job: Job }) {
  const t = useT();
  const { lang } = useLang();
  const owing = isOwed(job);
  const amount = owing ? owedOf(job) : (job.total ?? 0);
  return (
    <Link to={`/jobs/${job.id}`} data-job={job.id} style={SLIP}>
      <i
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 6,
          borderRadius: "var(--r-s) 0 0 var(--r-s)",
          background: owing ? "var(--warn)" : "var(--rule)",
        }}
      />
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "var(--t17)",
          letterSpacing: "-0.02em",
        }}
      >
        {pickField(lang, job, "customer")}
      </div>
      <div
        style={{
          fontSize: "var(--t13)",
          color: "var(--muted)",
          gridColumn: 1,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {pickLine(lang, job.work)}
      </div>
      <div style={{ fontSize: "var(--t12)", color: "var(--muted)", marginTop: 4, gridColumn: 1 }}>
        {t("m.shop.job.number", { n: job.number })},{" "}
        {weekdayDateShort(lang, job.created_at || job.at)}
      </div>
      <div style={{ gridColumn: 2, gridRow: "1 / 4", textAlign: "right", minWidth: 76 }}>
        {amount > 0 ? (
          <>
            <b
              style={{
                display: "block",
                fontSize: "var(--t20)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {money(amount)}
            </b>
            {owing ? (
              <span style={{ fontSize: "var(--t12)", color: "var(--muted)" }}>
                {t("r3.home.left", undefined)}
              </span>
            ) : null}
          </>
        ) : (
          <span style={{ fontSize: "var(--t12)", color: "var(--muted)", whiteSpace: "nowrap" }}>
            {t("r3.home.noBillYet", undefined)}
          </span>
        )}
      </div>
    </Link>
  );
}

/** The open jobs as slips, or one line when there are none. */
export function OpenSlips({ home, columns = 1 }: { home: SoloHome; columns?: number }) {
  const t = useT();
  if (home.open.length === 0) {
    return (
      <p style={{ color: "var(--muted)", fontSize: "var(--t15)" }}>
        {t("r3.home.noOpen", undefined)}
      </p>
    );
  }
  return (
    <div
      style={{
        display: "grid",
        gap: 10,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      }}
    >
      {home.open.map((job) => (
        <Slip key={job.id} job={job} />
      ))}
    </div>
  );
}

/** Section title row: "Open jobs" and its action. */
export function SectionHead({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        padding: "20px 0 8px",
      }}
    >
      <h2
        style={{
          margin: 0,
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: "var(--t20)",
          letterSpacing: "-0.03em",
        }}
      >
        {children}
      </h2>
      {action}
    </div>
  );
}
