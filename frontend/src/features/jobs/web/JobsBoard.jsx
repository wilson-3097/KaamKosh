// The board of a manager's job cards (en-web-meena-board): four status columns of cards. The card
// of the job just made by voice is highlighted and carries "Just made".

import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WPersonChip } from "@/components/ts/w/WPerson.jsx";
import { LateBadge, PaymentBadge } from "@/features/job/web/jobParts.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { dueText, money } from "@/lib/format.js";
import ProfitLine from "../ProfitLine.jsx";

const BOARD = { display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "flex-start" };
const COLUMN = {
  flex: "1 1 200px",
  boxSizing: "border-box",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  padding: "12px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
};
const COLUMN_HEAD = { display: "flex", alignItems: "center", gap: "8px" };
const SWATCH_BOX = { width: "10px", height: "10px", borderRadius: "3px" };
const COLUMN_NAME = { fontSize: "14px", fontWeight: "600" };
const COLUMN_COUNT = { fontSize: "13px", color: "var(--ink-muted)" };
// The card is a link to the job; the artboard's <div> string plus the two declarations that keep a
// link looking like the card.
const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "12px",
  borderRadius: "12px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  color: "inherit",
  textDecoration: "none",
};
// The job just made: a 2px teal border and the teal-soft fill.
const CARD_MADE = {
  ...CARD,
  border: "2px solid var(--primary)",
  background: "var(--primary-soft)",
};
const TOP = { display: "flex", alignItems: "baseline", gap: "8px" };
const NUMBER = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" };
const NAMES = { fontSize: "14px", fontWeight: "600" };
const LINE = { fontSize: "13px", lineHeight: "1.45" };
const META = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const DUE = { display: "inline-flex", alignItems: "center", gap: "4px" };
const OVERDUE = { color: "var(--danger-text)", fontWeight: "500" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "4px" };

// The swatch of each column, as drawn.
const SWATCH = {
  new: "var(--info-text)",
  in_progress: "var(--primary-text)",
  waiting_parts: "var(--warning-text)",
  completed_today: "var(--success-text)",
};
const COLUMN_KEY = {
  new: "status.new",
  in_progress: "status.in_progress",
  waiting_parts: "status.waiting_parts",
  completed_today: "w.shop.tab.completed_today",
};

/** One card of the board. */
function BoardCard({ job, now, made, from }) {
  const t = useT();
  const { lang } = useLang();
  const done = job.status === "completed";
  const names = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  // A completed job shows its total and the day it was completed; an open one its latest line and due day.
  // (a technician's jobs carry no money: the work is shown instead)
  const hasMoney = done && job.labels?.total !== "";
  const line = hasMoney
    ? t("w.board.total", { amount: money(job.total) })
    : pickLine(lang, job.work);
  const day = done ? job.completed_at : job.due;
  const overdue = !done && job.overdue;
  const when = day ? dueText(lang, day, now, { short: true }) : "";
  const pay = done ? <PaymentBadge payment={job.payment} /> : null;
  const awaiting = done && !job.confirmed;
  const hasBadges = made || job.is_repeat || overdue || awaiting || (done && job.payment);
  return (
    <Link
      to={`/jobs/${job.id}`}
      state={{ from }}
      data-job={job.id}
      data-made={made ? "" : undefined}
      style={made ? CARD_MADE : CARD}
    >
      <div style={TOP}>
        <span style={NUMBER}>{job.number}</span>
        <span style={NAMES}>{names}</span>
      </div>
      <span style={LINE}>{line}</span>
      {hasMoney ? <ProfitLine job={job} /> : null}
      <div style={META}>
        {job.assignee ? <WPersonChip name={job.assignee} /> : <span />}
        {when ? (
          <span style={DUE}>
            <Icon name="calendar" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
            {overdue ? <span style={OVERDUE}>{when}</span> : when}
          </span>
        ) : null}
      </div>
      {hasBadges ? (
        <div style={BADGES}>
          {made ? (
            <WBadge tone="primary" icon="plus">
              {t("w.board.justMade")}
            </WBadge>
          ) : null}
          {job.is_repeat ? (
            <WBadge tone="neutral" icon="rotate-ccw">
              {t("status.repeat")}
            </WBadge>
          ) : null}
          {overdue ? <LateBadge /> : null}
          {awaiting ? (
            <WBadge tone="primary" icon="shield-check">
              {t("w.board.awaitingOk")}
            </WBadge>
          ) : null}
          {pay}
        </div>
      ) : null}
    </Link>
  );
}

/**
 * JobsBoard({ columns, now, madeId, from })
 * columns: [{ id, jobs }] from boardColumns() (New, In progress, Waiting for parts, Completed
 * today). madeId: the job whose card is highlighted. from: the address of this page, for the job
 * page's Back link.
 */
export default function JobsBoard({ columns, now, madeId = null, from }) {
  const t = useT();
  return (
    <div style={BOARD}>
      {columns.map((column) => (
        <section key={column.id} data-column={column.id} style={COLUMN}>
          <div style={COLUMN_HEAD}>
            <span style={{ ...SWATCH_BOX, background: SWATCH[column.id] }} />
            <span style={COLUMN_NAME}>{t(COLUMN_KEY[column.id])}</span>
            <span style={COLUMN_COUNT}>{column.jobs.length}</span>
          </div>
          {column.jobs.map((job) => (
            <BoardCard key={job.id} job={job} now={now} made={job.id === madeId} from={from} />
          ))}
        </section>
      ))}
    </div>
  );
}
