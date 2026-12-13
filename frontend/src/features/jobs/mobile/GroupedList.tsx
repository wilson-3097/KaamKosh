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
import type { JobsView } from "./jobsView.tsx";

// Cards: every customer or job is its own card with a gap between. List: one box of divided rows.
const CARDS = { display: "flex", flexDirection: "column", gap: "10px" } as const;
const LIST = {
  display: "flex",
  flexDirection: "column",
  background: "var(--card)",
  borderRadius: "20px",
  border: "1px solid oklch(0.25 0.01 180 / 0.11)",
  overflow: "hidden",
} as const;
const CARD = {
  background: "var(--card)",
  borderRadius: "20px",
  border: "1px solid oklch(0.25 0.01 180 / 0.11)",
  overflow: "hidden",
} as const;
// Press feel for a card (the mock's .jcard:active); none under reduced motion.
// The mockup's status chips: coin on warning for owed, clock for open, check for paid, document for no bill.
const TONE_WARN = { background: "var(--warn-soft)", color: "var(--warn)" };
const TONE_NEEM = { background: "var(--neem-soft)", color: "var(--neem)" };
const TONE_OK = { background: "var(--ok-soft)", color: "var(--ok)" };
const CHIP: Record<string, { icon: string; tone: typeof TONE_WARN }> = {
  owed: { icon: "coin", tone: TONE_WARN },
  open: { icon: "clock", tone: TONE_NEEM },
  paid: { icon: "check", tone: TONE_OK },
  nobill: { icon: "file-text", tone: TONE_NEEM },
};
const PRESS_CSS =
  ".kk-jcard{transition:transform .15s var(--ease,cubic-bezier(.22,1,.36,1))}.kk-jcard:active{transform:scale(.985)}@media (prefers-reduced-motion:reduce){.kk-jcard{transition:none}.kk-jcard:active{transform:none}}";
const ROW = {
  display: "grid",
  gridTemplateColumns: "44px minmax(0,1fr) auto",
  gap: "10px",
  alignItems: "center",
  boxSizing: "border-box",
  minHeight: "64px",
  padding: "10px 12px",
  cursor: "pointer",
} as const;
const CARD_ROW = { gap: "4px 12px", padding: "14px", minHeight: 0 } as const;
const DIVIDED = { borderTop: "1px solid oklch(0.25 0.01 180 / 0.1)" } as const;
const KID = {
  ...ROW,
  gridTemplateColumns: "36px minmax(0,1fr) auto",
  minHeight: "52px",
  margin: "0 0 0 28px",
  padding: "8px 12px 8px 14px",
  background: "var(--paper-2)",
  borderLeft: "2px solid var(--primary-line)",
  borderTop: "1px dashed oklch(0.25 0.01 180 / 0.14)",
} as const;
const TINT = { background: "var(--primary-soft)" } as const;
const TEXT = { minWidth: 0, display: "flex", flexDirection: "column", gap: "1px" } as const;
const NAME_LINE = { display: "flex", alignItems: "center", gap: "8px", minWidth: 0 } as const;
const NAME = {
  color: "var(--ink)",
  fontFamily: "var(--fd, inherit)",
  fontSize: "16px",
  fontWeight: 700,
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
const SMALL_ROW = {
  display: "flex",
  minWidth: 0,
  fontSize: "13px",
  color: "var(--muted)",
} as const;
const WORK = {
  minWidth: 0,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;
const DATE = { flex: "none", whiteSpace: "pre" } as const;
const SIDE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  gap: "2px",
} as const;
const COMPACT = {
  gridTemplateColumns: "36px minmax(0,1fr) auto",
  minHeight: "56px",
  padding: "10px 14px",
} as const;
const METER = {
  gridColumn: "1 / -1",
  marginTop: "6px",
  height: "6px",
  borderRadius: "3px",
  background: "oklch(0.25 0.01 180 / 0.09)",
  overflow: "hidden",
} as const;
const LINE = {
  fontSize: "12px",
  fontWeight: 700,
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums",
} as const;
const AMOUNT = { fontSize: "15px", fontWeight: 800, fontVariantNumeric: "tabular-nums" } as const;
const FOOT = {
  ...KID,
  gridTemplateColumns: "minmax(0,1fr)",
  minHeight: "44px",
  cursor: "default",
  borderTop: "1px solid oklch(0.25 0.01 180 / 0.1)",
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
  // Right column: the amount (a dash with no bill) and one short coloured line, in Cards and List. A technician gets none of it.
  const side = (bill: number, left: number, kind: string) => {
    if (!showMoney) return <div style={SIDE} />;
    const line =
      kind === "owed" && left > 0
        ? { text: t("rd.jobs.due", { amount: money(left) }), color: "var(--warn)" }
        : kind === "paid"
          ? { text: t("pay.paid"), color: "var(--ok)" }
          : kind === "nobill"
            ? { text: t("rd.home.kind.nobill"), color: "var(--neem)" }
            : { text: t("rd.home.openJob"), color: "var(--neem)" };
    return (
      <div style={SIDE}>
        <b style={AMOUNT}>{kind === "nobill" ? "\u2014" : money(bill)}</b>
        <span style={{ ...LINE, color: line.color }}>{line.text}</span>
      </div>
    );
  };
  // Cards only: the thin paid-of-bill meter along the card's bottom (an empty track with no payment yet).
  const meter = (bill: number, left: number, kind: string) => {
    const share =
      kind === "paid" || (kind === "owed" && left <= 0)
        ? 1
        : kind === "owed" && bill > 0
          ? 1 - left / bill
          : 0;
    if (!cards || !showMoney) return null;
    return (
      <span aria-hidden="true" data-meter="" style={METER}>
        <i
          style={{
            display: "block",
            height: "100%",
            background: "var(--neem-fill)",
            borderRadius: "3px",
            transformOrigin: "left center",
            transform: `scaleX(${Math.min(1, Math.max(0, share))})`,
          }}
        />
      </span>
    );
  };
  const leftOf = (job: Job) => (isOwed(job) ? (job.due_amount ?? job.total ?? 0) : 0);
  const kindOf = (jobs: Job[], bill: number) => statusOf(jobs, !showMoney, bill).kind;
  const icon = (jobs: Job[], bill: number, size: 36 | 44) => {
    const { kind, key } = statusOf(jobs, !showMoney, bill);
    const look = CHIP[kind as string];
    if (!look) return <StatusIcon kind={kind} size={size} label={t(key)} />;
    return (
      <span
        role="img"
        aria-label={t(key)}
        style={{
          width: size,
          height: size,
          borderRadius: "var(--r-card-inner, 10px)",
          display: "grid",
          placeItems: "center",
          flex: "none",
          ...look.tone,
        }}
      >
        <Icon name={look.icon} size={size === 36 ? 18 : 20} strokeWidth={2} style={undefined} />
      </span>
    );
  };
  const cards = view === "cards";
  const rowStyle = (i: number) => (cards ? CARD_ROW : { ...COMPACT, ...(i > 0 ? DIVIDED : null) });
  const jobMeter = (job: Job) => meter(job.total ?? 0, leftOf(job), kindOf([job], job.total ?? 0));
  const jobSide = (job: Job) => side(job.total ?? 0, leftOf(job), kindOf([job], job.total ?? 0));

  const listName = cards ? NAME : { ...NAME, fontSize: "15px" };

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
        className={cards ? "kk-jcard" : undefined}
        style={{
          ...ROW,
          ...rowStyle(index),
          ...(cards ? CARD : null),
          ...riseStyle(index),
          ...(hit ? TINT : null),
        }}
      >
        {icon([job], job.total ?? 0, cards ? 44 : 36)}
        <div style={TEXT}>
          <Link to={`/jobs/${job.id}`} style={listName}>
            {job.customer || t("reply.noCustomer")}
          </Link>
          <span style={SMALL_ROW}>
            <span style={WORK}>{pick.line(job.work)}</span>
            <span style={DATE}>
              {pick.line(job.work) ? " · " : ""}
              {monthDay(lang, job.created_at || job.at)}
            </span>
          </span>
        </div>
        {jobSide(job)}
        {jobMeter(job)}
      </div>
    );
  }

  return (
    <div style={cards ? CARDS : LIST}>
      {cards ? <style>{PRESS_CSS}</style> : null}
      {rows.map((row, i) => {
        if (row.count === 1) return single(row, i);
        const expanded = isOpen(row);
        const hit = highlightId !== null && row.jobs.some((job) => job.id === highlightId);
        const name = row.latest.customer;
        const link = customerLinks && row.customer_id ? rowPath(row) : null;
        const kids = link ? row.shown.slice(0, KIDS_SHOWN.phone) : row.shown;
        return (
          <div
            key={row.key}
            data-row={row.key}
            className={cards ? "kk-jcard" : undefined}
            style={cards ? { ...CARD, ...riseStyle(i) } : undefined}
          >
            <div
              {...openerProps(expanded, () => toggle(row.key))}
              data-highlight={hit ? "" : undefined}
              style={{
                ...ROW,
                ...rowStyle(i),
                ...(cards ? null : riseStyle(i)),
                ...(hit ? TINT : null),
              }}
            >
              {icon(row.jobs, row.bill, cards ? 44 : 36)}
              <div style={TEXT}>
                <span style={NAME_LINE}>
                  {link ? (
                    <Link to={link} style={listName}>
                      {name}
                    </Link>
                  ) : (
                    <span style={listName}>{name || t("reply.noCustomer")}</span>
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
                <span style={SMALL_ROW}>
                  <span style={WORK}>{pick.line(row.latest.work)}</span>
                  <span style={DATE}>
                    {pick.line(row.latest.work) ? " · " : ""}
                    {monthDay(lang, row.latest.created_at || row.latest.at)}
                  </span>
                </span>
              </div>
              {side(row.bill, row.left, kindOf(row.jobs, row.bill))}
              {meter(row.bill, row.left, kindOf(row.jobs, row.bill))}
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
