// The team shop's job list parts: the tab row, the day heading and the job card of the new list
// (en-gap-jobs-filtered, en-gap-sort-flat, en-gap-tech-jobs). The manager's card shows the money;
// the technician's never does.

import { Link } from "react-router-dom";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { dayDiff, dueText, monthDay } from "@/lib/format.js";
import ProfitLine from "../ProfitLine.jsx";

const TABS = { display: "flex", gap: "4px", overflow: "hidden" };
const TAB = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "40px",
  padding: "0 12px",
  borderRadius: "999px",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  cursor: "pointer",
  whiteSpace: "nowrap",
  border: "1px solid transparent",
  background: "transparent",
  color: "var(--ink-muted)",
};
const TAB_ON = {
  ...TAB,
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
};
const TAB_COUNT = { fontSize: "13px", fontWeight: "600" };
const DAY = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "12px 14px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  textDecoration: "none",
  color: "var(--ink)",
};
const HEAD = { display: "flex", alignItems: "baseline", gap: "8px" };
const NUMBER = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const TITLE = { flex: "1", fontSize: "17px", fontWeight: "600" };
const AMOUNT = {
  fontSize: "18px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
};
const META = { fontSize: "15px", color: "var(--ink-muted)" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "6px" };
const NOTE = { fontSize: "15px", lineHeight: "1.45", color: "var(--ink-muted)" };

const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};
const PAYMENT = {
  received: { tone: "success", icon: "wallet" },
  pending: { tone: "warning", icon: "clock" },
  partial: { tone: "warning", icon: "wallet" },
};

/** The tabs: `tabs` is [{ id, label, count, on, onClick }]. The counts are the whole shop's. */
export function TabRow({ tabs }) {
  return (
    <div style={TABS} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.on ? "true" : "false"}
          data-tab={tab.id}
          onClick={tab.onClick}
          style={tab.on ? TAB_ON : TAB}
        >
          {tab.label}
          {tab.count === null || tab.count === undefined ? null : (
            <span style={TAB_COUNT}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** A day's heading, as the server labelled it. */
export function DayHeading({ children }) {
  return <div style={DAY}>{children}</div>;
}

/** The note under a technician's list. */
export function TechNote({ children }) {
  return <span style={NOTE}>{children}</span>;
}

/**
 * One job. `money` shows the amount and the payment badge (manager); a technician's card draws the
 * due day and the work line and the status badges instead. `flat` (an amount sort) puts the job's
 * day in the line instead of its status, since there are no day headings.
 */
export function TeamJobCard({ job, money, flat = false, now }) {
  const t = useT();
  const { lang } = useLang();
  const pick = usePick();
  const title = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  const work = pick.line(job.work);
  const open = job.status !== "completed";
  const due = job.due && open ? dueText(lang, job.due, now, { phrase: true }) : "";
  let meta;
  if (money) {
    const when = flat
      ? dayDiff(job.at, now) === 0
        ? t("gap.jm.today")
        : monthDay(lang, job.at)
      : pick.line(job.labels?.status).toLowerCase();
    meta = [job.assignee, when, !flat && job.confirmed ? t("gap.jm.confirmed") : ""];
  } else {
    meta = [due, work];
  }
  const line = meta.filter(Boolean).join(" · ");
  const status = STATUS[job.status];
  const pay = PAYMENT[job.payment];
  const late = job.overdue && open;
  return (
    <Link
      to={`/jobs/${job.id}`}
      data-job={job.id}
      data-status={job.status}
      className="kk-hover-surface"
      style={CARD}
    >
      <div style={HEAD}>
        <span style={NUMBER}>{job.number}</span>
        <span style={TITLE}>{title}</span>
        {money && job.total > 0 ? <span style={AMOUNT}>{job.labels?.total}</span> : null}
      </div>
      {line ? <span style={META}>{line}</span> : null}
      {money ? <ProfitLine job={job} /> : null}
      {money ? (
        pay || late ? (
          <div style={BADGES}>
            {pay ? (
              <MBadge tone={pay.tone} icon={pay.icon} data-pay={job.payment}>
                {pick.line(job.labels?.payment)}
              </MBadge>
            ) : null}
            {late ? (
              <MBadge tone="danger" icon="triangle-alert">
                {t("status.late")}
              </MBadge>
            ) : null}
          </div>
        ) : null
      ) : status || late ? (
        <div style={BADGES}>
          {status ? (
            <MBadge tone={status.tone} icon={status.icon}>
              {t(`status.${job.status}`)}
            </MBadge>
          ) : null}
          {late ? (
            <MBadge tone="danger" icon="triangle-alert">
              {t("status.late")}
            </MBadge>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}
