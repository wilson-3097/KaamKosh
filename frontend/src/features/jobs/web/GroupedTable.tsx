// The jobs table of the web pages (solo, manager, technician): one row per customer. A customer with
// several jobs shows an "N jobs" chip and opens in place to list them; a customer with one job opens
// that job. `mode` "money" has Bill, Left to pay and Profit; "tech" has none of the money.
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { isOwed, owedOf } from "@/data/derive.js";
import RowDelete, { useCanDelete } from "@/features/job/web/RowDelete.jsx";
import { type GroupRow, type Job, rowPath } from "@/features/jobs/customerRows.tsx";
import {
  CountChip,
  KIDS_SHOWN,
  openerProps,
  RowChip,
  useOpenRows,
} from "@/features/jobs/groups.tsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, monthDay } from "@/lib/format.js";
import { riseStyle } from "@/lib/motion.ts";
import { customerProfit, isLoss, LOSS_COLOR, profitMoney } from "@/lib/profit.js";
import { useRowOpen } from "./useRowOpen.ts";

type Mode = "money" | "tech";
type Money = Job & { cost?: number; profit?: number | null };

const FRAME = {
  display: "block",
  width: "100%",
  background: "var(--card)",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-m, 16px)",
  boxShadow: "var(--sh-1)",
  overflow: "hidden",
} as const;
const COLUMNS = {
  money: "28px minmax(200px,1.7fr) 116px 70px 90px 100px 90px 32px",
  tech: "28px minmax(200px,1.7fr) 130px minmax(80px,1fr) 80px",
} as const;
const PLACE = {
  fontSize: "13.5px",
  color: "var(--muted)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;
const GRID = { display: "grid", gap: "14px", alignItems: "center", padding: "0 18px" } as const;
const HEAD = {
  height: "40px",
  fontSize: "13px",
  fontWeight: 600,
  color: "var(--muted)",
  background: "var(--paper-2)",
  borderBottom: "1px solid var(--rule)",
} as const;
const ROW = {
  minHeight: "58px",
  padding: "8px 18px",
  borderBottom: "1px solid var(--rule)",
  cursor: "pointer",
} as const;
const KID = {
  ...ROW,
  minHeight: "48px",
  background: "var(--paper-2)",
  borderStyle: "dashed",
} as const;
const TINT = { background: "var(--primary-soft)" } as const;
const BLOCK = { display: "block" } as const;
const RIGHT = { textAlign: "right", fontWeight: "inherit" } as const;
const LEFT = { textAlign: "left", fontWeight: "inherit" } as const;
const WHO = { display: "flex", alignItems: "center", gap: "12px", minWidth: 0 } as const;
const TEXT = { minWidth: 0, display: "flex", flexDirection: "column" } as const;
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
  color: "var(--muted)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;
const NUM = { textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: "14.5px" } as const;
const FOOT = {
  ...ROW,
  minHeight: "44px",
  background: "var(--paper-2)",
  cursor: "default",
} as const;
const FOOT_LINK = {
  color: "var(--primary-text)",
  fontWeight: 600,
  textDecoration: "none",
} as const;

/** The chevron that turns when a customer row is open (a job's own row shows it still). */
function Chevron({ open, still = false }: { open?: boolean; still?: boolean }) {
  return (
    <span
      style={{
        display: "grid",
        placeItems: "center",
        color: open ? "var(--primary-text)" : "var(--muted)",
        transform: open ? "rotate(90deg)" : undefined,
        transition: "transform .2s",
        opacity: still ? 0.5 : 1,
      }}
    >
      <Icon name="chevron-right" size={18} stroke="currentColor" strokeWidth={2} style={{}} />
    </span>
  );
}

function ProfitCell({ profit }: { profit: number | null | undefined }) {
  if (profit === null || profit === undefined)
    return <span style={{ ...NUM, display: "block", color: "var(--muted)" }}>–</span>;
  const loss = isLoss(profit);
  return (
    <span
      style={{
        ...NUM,
        display: "block",
        color: loss ? LOSS_COLOR : "var(--success-text)",
        fontWeight: 600,
      }}
    >
      {loss ? "−" : "+"}
      {profitMoney(profit)}
    </span>
  );
}

/**
 * GroupedTable({ rows, mode, now, from, highlightId, customerLinks, savedBadge })
 * rows: the output of rowsFor(). highlightId: a job to tint (its row opens to show it).
 * customerLinks: false for a technician, who has no customer pages. savedBadge: say "Just saved" on the tinted row.
 */
export default function GroupedTable({
  rows,
  mode,
  from,
  highlightId = null,
  customerLinks = true,
  savedBadge = false,
}: {
  rows: GroupRow[];
  mode: Mode;
  now?: Date;
  from: string;
  highlightId?: number | null;
  customerLinks?: boolean;
  savedBadge?: boolean;
}) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang } = useLang() as { lang: string };
  const canDelete = useCanDelete() && mode === "money";
  const open = useRowOpen(from);
  const tech = mode === "tech";
  const { isOpen, toggle } = useOpenRows(
    (row) => highlightId !== null && row.jobs.some((job) => job.id === highlightId),
  );
  const grid = { ...GRID, gridTemplateColumns: COLUMNS[mode] };

  const date = (job: Job) => monthDay(lang, job.created_at || job.at);
  const moneyCells = (
    jobs: Job[],
    bill: number,
    left: number,
    profit: number | null | undefined,
  ) => (
    <>
      <td style={NUM}>{bill > 0 ? money(bill) : "–"}</td>
      <td style={{ ...NUM, color: left > 0 ? "var(--warning-text)" : "var(--muted)" }}>
        {left > 0 ? money(left) : "–"}
      </td>
      <td>
        <ProfitCell profit={jobs.some((job) => (job as Money).cost) ? profit : null} />
      </td>
    </>
  );
  const deleteCell = (job: Job) => (canDelete && job ? <RowDelete job={job} /> : null);
  const place = (job: Job) => pickField(lang, job, "place") || "–";

  function jobRow(job: Job, kid: boolean, index: number, rowKey?: string) {
    const hit = job.id === highlightId;
    const name = job.customer;
    const work = pickLine(lang, job.work);
    const owed = isOwed(job) ? owedOf(job) : 0;
    return (
      <tr
        key={job.id}
        data-row={rowKey}
        data-job={job.id}
        data-highlight={hit ? "" : undefined}
        data-kid={kid ? "" : undefined}
        className="kk-row-link"
        onClick={open(job.id)}
        style={{
          ...grid,
          ...(kid ? KID : ROW),
          ...(kid ? null : riseStyle(index)),
          ...(hit ? TINT : null),
        }}
      >
        <td>{kid ? null : <Chevron still />}</td>
        <td style={WHO}>
          {kid ? null : (
            <Avatar name={name || "?"} size={36} phone={undefined} photo={undefined} style={{}} />
          )}
          <div style={TEXT}>
            <span style={NAME_LINE}>
              <Link
                to={`/jobs/${job.id}`}
                state={{ from }}
                style={kid ? { ...NAME, fontSize: "14.5px" } : NAME}
              >
                {kid ? work || `#${job.number}` : name || t("reply.noCustomer")}
              </Link>
              {hit && savedBadge ? (
                <WBadge tone="primary" icon="check">
                  {t("w.solo.justSaved")}
                </WBadge>
              ) : null}
            </span>
            <span style={SMALL}>{kid ? `#${job.number}` : work}</span>
          </div>
        </td>
        <td>
          <RowChip jobs={[job]} tech={tech} />
        </td>
        {tech ? <td style={PLACE}>{place(job)}</td> : null}
        <td style={{ ...(tech ? RIGHT : null), fontSize: "13.5px", color: "var(--muted)" }}>
          {date(job)}
        </td>
        {tech ? null : (
          <>
            {moneyCells([job], job.total ?? 0, owed, (job as Money).profit)}
            <td style={{ textAlign: "right" }}>{deleteCell(job)}</td>
          </>
        )}
      </tr>
    );
  }

  return (
    <table aria-label={t("nav.jobs")} style={FRAME}>
      <thead style={BLOCK}>
        <tr style={{ ...grid, ...HEAD }}>
          <th />
          <th style={LEFT}>{t("jobs.g.col.customer")}</th>
          <th style={LEFT}>{t("jobs.g.col.status")}</th>
          {tech ? <th style={LEFT}>{t("jobs.g.col.place")}</th> : null}
          <th style={tech ? RIGHT : LEFT}>{t("jobs.g.col.date")}</th>
          {tech ? null : (
            <>
              <th style={RIGHT}>{t("r3.jobs.bill")}</th>
              <th style={RIGHT}>{t("r3.jobs.left")}</th>
              <th style={RIGHT}>{t("job.profit")}</th>
              <th />
            </>
          )}
        </tr>
      </thead>
      <tbody style={BLOCK}>
        {rows.map((row, i) => {
          if (row.count === 1) return jobRow(row.shown[0], false, i, row.key);
          const expanded = isOpen(row);
          const hit = highlightId !== null && row.jobs.some((job) => job.id === highlightId);
          const name = row.latest.customer;
          const link = customerLinks && row.customer_id ? rowPath(row) : null;
          const kids = link ? row.shown.slice(0, KIDS_SHOWN.web) : row.shown;
          return (
            <Fragment key={row.key}>
              <tr
                data-row={row.key}
                data-highlight={hit ? "" : undefined}
                {...openerProps(expanded, () => toggle(row.key))}
                style={{ ...grid, ...ROW, ...riseStyle(i), ...(hit ? TINT : null) }}
              >
                <td>
                  <Chevron open={expanded} />
                </td>
                <td style={WHO}>
                  <Avatar
                    name={name || "?"}
                    size={36}
                    phone={undefined}
                    photo={undefined}
                    style={{}}
                  />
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
                    <span style={SMALL}>{pickLine(lang, row.latest.work)}</span>
                  </div>
                </td>
                <td>
                  <RowChip jobs={row.shown} tech={tech} />
                </td>
                {tech ? <td style={PLACE}>{place(row.latest)}</td> : null}
                <td style={{ ...(tech ? RIGHT : null), fontSize: "13.5px", color: "var(--muted)" }}>
                  {date(row.latest)}
                </td>
                {tech ? null : (
                  <>
                    {moneyCells(row.jobs, row.bill, row.left, customerProfit(row.jobs))}
                    <td />
                  </>
                )}
              </tr>
              {expanded ? kids.map((job) => jobRow(job, true, 0)) : null}
              {expanded && link ? (
                <tr style={{ ...grid, ...FOOT }}>
                  <td />
                  <td
                    style={{
                      gridColumn: "2 / -1",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Link to={link} style={FOOT_LINK}>
                      {t("jobs.g.open", { name, n: row.count })}
                    </Link>
                    <Icon
                      name="chevron-right"
                      size={15}
                      stroke="var(--primary-text)"
                      strokeWidth={2}
                      style={{}}
                    />
                  </td>
                </tr>
              ) : null}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
