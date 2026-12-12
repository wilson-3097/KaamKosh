// The grouped jobs list, shared by the web tables and the phone lists: one row per customer, opened in
// place to show its jobs. Holds the "N jobs" chip, the status of a job as one chip (no help bulb), and
// the open/close state with its keyboard and click rules.
import { type KeyboardEvent, type MouseEvent, useState } from "react";
import type { StatusKind } from "@/components/ts/m/redesign/index.ts";
import { StateChip } from "@/components/ts/r3/index.ts";
import { isOwed } from "@/data/derive.js";
import { useT } from "@/i18n/index.jsx";
import { customerProfit, isLoss } from "@/lib/profit.js";
import { type GroupRow, type Job, LATE, WARN } from "./customerRows.tsx";

type Tone = { bg: string; fg: string };
type Look = { key: string; tone?: Tone; rank: number };
type Money = Job & { cost?: number; profit?: number | null };

const OK = { bg: "var(--success-soft)", fg: "var(--success-text)" };
const INFO = { bg: "var(--info-soft)", fg: "var(--info-text)" };

/** The most jobs an open row lists when a link to the customer's page carries the rest. */
export const KIDS_SHOWN = { web: 4, phone: 3 } as const;

/** What a job shows as its one chip. Money roles see payment first (what is owed matters), a technician only the work. */
export function lookOf(job: Job, tech: boolean): Look {
  if (job.overdue && (job.status !== "completed" || isOwed(job)))
    return { key: "status.late", tone: LATE, rank: 0 };
  if (!tech) {
    // a bill that is owed with nothing said about payment counts as Pending
    const pay = job.payment ?? (isOwed(job) ? "pending" : null);
    if (pay === "pending") return { key: "pay.pending", tone: WARN, rank: 1 };
    if (pay === "partial") return { key: "pay.partial", tone: INFO, rank: 3 };
    if (pay === "received") {
      const m = job as Money;
      return m.cost && m.cost > 0 && m.profit != null && isLoss(m.profit)
        ? { key: "job.loss", tone: LATE, rank: 6 }
        : { key: "pay.paid", tone: OK, rank: 8 };
    }
  }
  const status = {
    waiting_parts: { tone: WARN, rank: 2 },
    new: { tone: INFO, rank: 4 },
    in_progress: { tone: undefined, rank: 5 },
    completed: { tone: OK, rank: 7 },
  }[job.status];
  return { key: `status.${job.status}`, ...status };
}

/** The chip of a row: its job's, or for a customer the one that needs attention most. */
export function RowChip({ jobs, tech }: { jobs: Job[]; tech: boolean }) {
  const t = useT() as (key: string) => string;
  const look = jobs.map((job) => lookOf(job, tech)).sort((a, b) => a.rank - b.rank)[0];
  return look ? <StateChip label={t(look.key)} tone={look.tone} /> : null;
}

/**
 * The status icon of a row and the string key that names it (the aria label), from the same look as the chip.
 * `bill` 0 with money on is "nobill" unless the jobs owe; a technician only sees open or done.
 */
export function statusOf(
  jobs: Job[],
  tech: boolean,
  bill: number,
): { kind: StatusKind; key: string } {
  const look = jobs.map((job) => lookOf(job, tech)).sort((a, b) => a.rank - b.rank)[0];
  const kind: StatusKind =
    (
      {
        "status.late": "owed",
        "pay.pending": "owed",
        "pay.partial": "owed",
        "job.loss": "loss",
        "pay.paid": "paid",
        "status.completed": "paid",
      } as Record<string, StatusKind>
    )[look.key] ?? "open";
  // a loss shows even before the payment is said
  const profit = customerProfit(jobs);
  if (!tech && kind !== "owed" && profit !== null && isLoss(profit))
    return { kind: "loss", key: "job.loss" };
  if (!tech && kind !== "owed" && !(bill > 0)) return { kind: "nobill", key: "rd.jobs.nobill" };
  return { kind, key: look.key };
}

const COUNT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  flex: "none",
  height: "22px",
  padding: "0 9px 0 7px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  border: "1px solid var(--primary-line)",
  fontSize: "12px",
  fontWeight: 700,
} as const;

/** "3" with a stacked-cards icon: the customer's job count. The words are for screen readers and the tooltip. */
export function CountChip({ count }: { count: number }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const label = t("r3.jobs.count.many", { n: count });
  return (
    <span role="img" aria-label={label} title={label} data-count={count} style={COUNT}>
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="9" width="12" height="10" rx="2" />
        <path d="M8 5h10a2 2 0 0 1 2 2v8" />
      </svg>
      {count}
    </span>
  );
}

/** Which customer rows are open. A row that must show (a job just saved) counts as open. */
export function useOpenRows(forced: (row: GroupRow) => boolean = () => false) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((now) => {
      const next = new Set(now);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return { isOpen: (row: GroupRow) => open.has(row.key) || forced(row), toggle };
}

/** The props of an openable row: a click anywhere but on a link or button, Enter and Space, and aria-expanded. */
export function openerProps(expanded: boolean, toggle: () => void) {
  return {
    role: "button",
    tabIndex: 0,
    "aria-expanded": expanded,
    onClick: (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest("a, button")) return;
      toggle();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " "))
        return;
      event.preventDefault();
      toggle();
    },
  };
}
