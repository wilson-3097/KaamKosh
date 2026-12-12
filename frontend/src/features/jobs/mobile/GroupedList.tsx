// The jobs list of the phone pages (solo, manager, technician): one card row per customer. A customer
// with several jobs shows an "N jobs" chip and opens in place to list them; one job opens that job.
// `money` false (a technician) draws no amounts.
import { Link, useNavigate } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { type GroupRow, type Job, rowPath } from "@/features/jobs/customerRows.tsx";
import {
  CountChip,
  KIDS_SHOWN,
  openerProps,
  RowChip,
  useOpenRows,
} from "@/features/jobs/groups.tsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money, monthDay } from "@/lib/format.js";
import { riseStyle } from "@/lib/motion.ts";
import { customerProfit } from "@/lib/profit.js";
import ProfitLine from "../ProfitLine.jsx";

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
  gridTemplateColumns: "28px minmax(0,1fr) auto",
  gap: "10px",
  alignItems: "center",
  minHeight: "60px",
  padding: "10px 12px",
  borderBottom: "1px solid var(--rule)",
  cursor: "pointer",
} as const;
const KID = {
  ...ROW,
  gridTemplateColumns: "minmax(0,1fr) auto",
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
}: {
  rows: GroupRow[];
  money: boolean;
  highlightId?: number | null;
  customerLinks?: boolean;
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
  const side = (jobs: Job[], bill: number) => (
    <div style={SIDE}>
      {showMoney && bill > 0 ? <b style={AMOUNT}>{money(bill)}</b> : null}
      {showMoney ? <ProfitLine job={jobs[0]} profit={customerProfit(jobs)} /> : null}
      <RowChip jobs={jobs} tech={!showMoney} />
    </div>
  );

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
        style={{ ...ROW, ...riseStyle(index), ...(hit ? TINT : null) }}
      >
        <Avatar
          name={job.customer || "?"}
          size={28}
          phone={undefined}
          photo={undefined}
          style={{}}
        />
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
        {side([job], job.total ?? 0)}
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
              style={{ ...ROW, ...riseStyle(i), ...(hit ? TINT : null) }}
            >
              <span
                style={{
                  display: "grid",
                  placeItems: "center",
                  color: expanded ? "var(--primary-text)" : "var(--muted)",
                  transform: expanded ? "rotate(90deg)" : undefined,
                  transition: "transform .2s",
                }}
              >
                <Icon
                  name="chevron-right"
                  size={18}
                  stroke="currentColor"
                  strokeWidth={2}
                  style={{}}
                />
              </span>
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
              {side(row.shown, row.bill)}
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
                    <div style={TEXT}>
                      <Link to={`/jobs/${job.id}`} style={{ ...NAME, fontSize: "15px" }}>
                        {pick.line(job.work) || `#${job.number}`}
                      </Link>
                      <span
                        style={SMALL}
                      >{`#${job.number} · ${monthDay(lang, job.created_at || job.at)}`}</span>
                    </div>
                    {side([job], job.total ?? 0)}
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
