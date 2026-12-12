// The jobs list of the phone pages (solo, manager, technician): one card row per customer. A customer
// with several jobs shows an "N jobs" chip and opens in place to list them; one job opens that job.
// `money` false (a technician) draws no amounts.
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { StatusIcon } from "@/components/ts/m/redesign/index.ts";
import { isOwed } from "@/data/derive.js";
import { type GroupRow, type Job, rowPath } from "@/features/jobs/customerRows.tsx";
import {
  CountChip,
  KIDS_SHOWN,
  openerProps,
  statusOf,
  useOpenRows,
} from "@/features/jobs/groups.tsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money, monthDay } from "@/lib/format.js";
import { riseStyle } from "@/lib/motion.ts";
import { customerProfit, profitMoney } from "@/lib/profit.js";
import type { JobsView } from "./jobsView.tsx";

const LIST = {
  display: "flex",
  flexDirection: "column",
  background: "var(--card)",
  borderRadius: "var(--r-m, 16px)",
  border: "1px solid var(--rule)",
  boxShadow: "var(--sh-1)",
  overflow: "hidden",
} as const;
const ROW = {
  display: "grid",
  gridTemplateColumns: "44px minmax(0,1fr) auto",
  gap: "10px",
  alignItems: "center",
  minHeight: "64px",
  padding: "10px 12px",
  borderBottom: "1px solid var(--rule)",
  cursor: "pointer",
} as const;
const KID = {
  ...ROW,
  gridTemplateColumns: "36px minmax(0,1fr) auto",
  minHeight: "52px",
  margin: "0 0 0 28px",
  padding: "8px 12px 8px 14px",
  background: "var(--paper-2)",
  borderLeft: "2px solid var(--primary-line)",
  borderBottomStyle: "dashed",
} as const;
const TINT = { background: "var(--primary-soft)" } as const;
const TEXT = { minWidth: 0, display: "flex", flexDirection: "column", gap: "1px" } as const;
const NAME_LINE = { display: "flex", alignItems: "center", gap: "8px", minWidth: 0 } as const;
const NAME = {
  color: "var(--ink)",
  fontFamily: "var(--fd, inherit)",
  fontSize: "16px",
  fontWeight: 600,
  textDecoration: "none",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;
const SMALL = {
  fontSize: "13px",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;
const SIDE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  gap: "3px",
} as const;
const COMPACT = { minHeight: "48px", padding: "6px 12px" } as const;
const METER = {
  width: "64px",
  height: "4px",
  borderRadius: "2px",
  background: "var(--line-a)",
  overflow: "hidden",
} as const;
const LINE = { fontSize: "12px", fontWeight: 600, whiteSpace: "nowrap" } as const;
const AMOUNT = { fontSize: "16px", fontWeight: 600, fontVariantNumeric: "tabular-nums" } as const;
const FOOT = {
  ...KID,
  gridTemplateColumns: "minmax(0,1fr)",
  minHeight: "44px",
  cursor: "default",
  borderBottomStyle: "solid",
} as const;
const FOOT_LINK = {
  color: "var(--primary-text)",
  fontWeight: 600,
  textDecoration: "none",
} as const;

/**
 * GroupedList({ rows, money, highlightId, customerLinks })
 * rows: the output of rowsFor(). highlightId: a job to tint (its row opens to show it).
 * customerLinks: false for a technician, who has no customer pages.
 */
export default function GroupedList({
  rows,
  money: showMoney,
  highlightId = null,
  customerLinks = true,
  view = "cards",
}: {
  rows: GroupRow[];
  money: boolean;
  highlightId?: number | null;
  customerLinks?: boolean;
  view?: JobsView;
}) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang } = useLang() as { lang: string };
  const pick = usePick() as { line: (value: unknown) => string };
  const navigate = useNavigate();
  const { isOpen, toggle } = useOpenRows(
    (row) => highlightId !== null && row.jobs.some((job) => job.id === highlightId),
  );

  const goJob = (id: number) => (event: { target: EventTarget }) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    navigate(`/jobs/${id}`);
  };
  // The amount, and in Cards one short coloured line and the paid-of-bill meter. A technician gets none of it.
  const side = (jobs: Job[], bill: number, left: number, kind: string) => {
    if (!showMoney) return <div style={SIDE} />;
    if (kind === "nobill")
      return (
        <div style={SIDE}>
          <span style={{ ...LINE, color: "var(--muted)" }}>{t("rd.jobs.nobill")}</span>
        </div>
      );
    const line =
      kind === "owed"
        ? { text: t("rd.jobs.due", { amount: money(left) }), color: "var(--warning-text)" }
        : kind === "loss"
          ? {
              text: `${t("job.loss")} ${profitMoney(customerProfit(jobs) ?? 0)}`,
              color: "var(--danger-text)",
            }
          : kind === "paid"
            ? { text: t("pay.paid"), color: "var(--success-text)" }
            : null;
    const share = kind === "paid" || kind === "loss" ? 1 : kind === "owed" ? 1 - left / bill : 0;
    return (
      <div style={SIDE}>
        <b style={AMOUNT}>{money(bill)}</b>
        {view === "cards" && line ? (
          <span style={{ ...LINE, color: line.color }}>{line.text}</span>
        ) : null}
        {view === "cards" && share > 0 ? (
          <span aria-hidden="true" data-meter="" style={METER}>
            <i
              style={{
                display: "block",
                height: "100%",
                background: kind === "loss" ? "var(--danger-text)" : "var(--success-text)",
                transformOrigin: "left center",
                transform: `scaleX(${Math.min(1, share)})`,
              }}
            />
          </span>
        ) : null}
      </div>
    );
  };
  const leftOf = (job: Job) => (isOwed(job) ? (job.due_amount ?? job.total ?? 0) : 0);
  const kindOf = (jobs: Job[], bill: number) => statusOf(jobs, !showMoney, bill).kind;
  const icon = (jobs: Job[], bill: number, size: 36 | 44) => {
    const { kind, key } = statusOf(jobs, !showMoney, bill);
    return <StatusIcon kind={kind} size={size} label={t(key)} />;
  };
  const rowStyle = view === "list" ? COMPACT : null;
  const jobSide = (job: Job) =>
    side([job], job.total ?? 0, leftOf(job), kindOf([job], job.total ?? 0));

  function single(row: GroupRow, index: number) {
    const job = row.shown[0];
    const hit = job.id === highlightId;
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the name link inside opens the same job for the keyboard
      <div
        key={row.key}
        data-row={row.key}
        data-job={job.id}
        data-highlight={hit ? "" : undefined}
        onClick={goJob(job.id)}
        style={{ ...ROW, ...rowStyle, ...riseStyle(index), ...(hit ? TINT : null) }}
      >
        {icon([job], job.total ?? 0, 44)}
        <div style={TEXT}>
          <Link to={`/jobs/${job.id}`} style={NAME}>
            {job.customer || t("reply.noCustomer")}
          </Link>
          <span style={SMALL}>
            {[pick.line(job.work), monthDay(lang, job.created_at || job.at)]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        {jobSide(job)}
      </div>
    );
  }

  return (
    <div style={LIST}>
      {rows.map((row, i) => {
        if (row.count === 1) return single(row, i);
        const expanded = isOpen(row);
        const hit = highlightId !== null && row.jobs.some((job) => job.id === highlightId);
        const name = row.latest.customer;
        const link = customerLinks && row.customer_id ? rowPath(row) : null;
        const kids = link ? row.shown.slice(0, KIDS_SHOWN.phone) : row.shown;
        return (
          <div key={row.key} data-row={row.key}>
            <div
              {...openerProps(expanded, () => toggle(row.key))}
              data-highlight={hit ? "" : undefined}
              style={{ ...ROW, ...rowStyle, ...riseStyle(i), ...(hit ? TINT : null) }}
            >
              {icon(row.jobs, row.bill, 44)}
              <div style={TEXT}>
                <span style={NAME_LINE}>
                  {link ? (
                    <Link to={link} style={NAME}>
                      {name}
                    </Link>
                  ) : (
                    <span style={NAME}>{name || t("reply.noCustomer")}</span>
                  )}
                  <CountChip count={row.count} />
                  <span
                    aria-hidden="true"
                    style={{
                      display: "grid",
                      flex: "none",
                      color: expanded ? "var(--primary-text)" : "var(--muted)",
                      transform: expanded ? "rotate(90deg)" : undefined,
                      transition: "transform .2s",
                    }}
                  >
                    <Icon
                      name="chevron-right"
                      size={16}
                      stroke="currentColor"
                      strokeWidth={2}
                      style={{}}
                    />
                  </span>
                </span>
                <span style={SMALL}>
                  {[
                    pick.line(row.latest.work),
                    monthDay(lang, row.latest.created_at || row.latest.at),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              {side(row.jobs, row.bill, row.left, kindOf(row.jobs, row.bill))}
            </div>
            {expanded
              ? kids.map((job) => (
                  // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the work link inside opens the same job for the keyboard
                  <div
                    key={job.id}
                    data-job={job.id}
                    data-kid=""
                    data-highlight={job.id === highlightId ? "" : undefined}
                    onClick={goJob(job.id)}
                    style={{ ...KID, ...(job.id === highlightId ? TINT : null) }}
                  >
                    {icon([job], job.total ?? 0, 36)}
                    <div style={TEXT}>
                      <Link to={`/jobs/${job.id}`} style={{ ...NAME, fontSize: "15px" }}>
                        {pick.line(job.work) || `#${job.number}`}
                      </Link>
                      <span
                        style={SMALL}
                      >{`#${job.number} · ${monthDay(lang, job.created_at || job.at)}`}</span>
                    </div>
                    {jobSide(job)}
                  </div>
                ))
              : null}
            {expanded && link ? (
              <div style={FOOT}>
                <Link to={link} style={FOOT_LINK}>
                  {t("jobs.g.open", { name, n: row.count })}
                </Link>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
