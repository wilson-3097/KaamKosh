// The R3 jobs list: one row per customer (groupByCustomer), shared by the solo web table and the
// solo phone cards. Pure helpers, the owed line, the skeleton and the offline hook live here.
import { type ReactNode, useEffect, useState } from "react";
import { Skeleton } from "@/components/ts/r3/index.ts";
import { groupByCustomer, isOwed } from "@/data/derive.js";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

export type Row = ReturnType<typeof groupByCustomer>[number];
export type Job = Row["jobs"][number];

/** True while the browser has a network; the list then says it shows saved jobs. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** A customer row plus the jobs of it that pass the tab, search and filters (the ones an open row lists). */
export type GroupRow = Row & { shown: Job[] };

/**
 * The customer rows to draw. Grouping runs on every job, so "N jobs", Bill and Left to pay do not
 * change with a filter; a row stays when one of its jobs is in `shown`. `pendingOnly` keeps the jobs that owe.
 * `keepOrder` puts the rows in the order of `shown` (a shop list keeps the server's sort); else newest first.
 */
export function rowsFor(
  all: Job[],
  shown: Job[],
  pendingOnly = false,
  keepOrder = false,
): GroupRow[] {
  const kept = pendingOnly ? shown.filter(isOwed) : shown;
  const at = new Map(kept.map((job, i) => [job.id, i]));
  const rows = groupByCustomer(all)
    .map((row) => ({ ...row, shown: row.jobs.filter((job) => at.has(job.id)) }))
    .filter((row) => row.shown.length > 0);
  if (keepOrder) {
    const first = (row: GroupRow) => Math.min(...row.shown.map((job) => at.get(job.id) ?? 0));
    rows.sort((a, b) => first(a) - first(b));
  }
  return rows;
}

/** Where a row's name goes: the lone job, or the customer's page when the customer has several jobs. */
export const rowPath = (row: Row): string =>
  row.customer_id && row.count > 1 ? `/customers/${row.customer_id}` : `/jobs/${row.latest.id}`;

export const WARN = { bg: "var(--warning-soft)", fg: "var(--warning-text)" };
export const LATE = { bg: "var(--danger-soft)", fg: "var(--danger-text)" };

/** The word and colour of what a customer still owes (nothing owed: null). */
export function owedLook(row: Row) {
  if (!(row.left > 0)) return null;
  const owing = row.jobs.filter(isOwed);
  if (owing.some((job) => job.overdue === true)) return { word: "status.late", tone: LATE };
  if (owing.some((job) => job.payment === "partial")) return { word: "pay.partial", tone: WARN };
  return { word: "pay.pending", tone: WARN };
}

/** The owed total as plain text ("₹10,800 pending"); not a button, and its count is the Pending tab's. */
export function owedLine(
  t: (key: string, vars?: Record<string, unknown>) => string,
  pending: { total: number; count: number },
): string {
  return t("r3.jobs.owedLine", { amount: money(pending.total) });
}

/** Still rows while the list loads (no shimmer loop). */
export function RowsSkeleton({ count = 6, children }: { count?: number; children?: ReactNode }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t("r3.states.loading")}
      style={{ display: "flex", flexDirection: "column", gap: 8 }}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed number of identical rows
          key={i}
          style={{
            display: "grid",
            gridTemplateColumns: "40px 1fr 60px",
            gap: 12,
            alignItems: "center",
            padding: 14,
            background: "var(--card)",
            borderRadius: "var(--r-m, 16px)",
          }}
        >
          <Skeleton width={40} height={40} radius="50%" />
          <Skeleton width="70%" height={12} />
          <Skeleton height={12} />
        </div>
      ))}
      {children}
    </div>
  );
}
