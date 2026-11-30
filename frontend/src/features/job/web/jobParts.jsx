// The small parts of the team's web job page and job list (web-raju-job141, web-raju-jobs): the
// status badges, the key-value row, the Confirmed card and the Earlier visits card of the job
// page, and the loading block and failure line of both pages.
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { PAY_TIP } from "@/features/jobs/payTip.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { clock24, istDay, money, monthDay } from "@/lib/format.js";

// The status of a job as its badge draws it: tone and icon; the word is "status.<status>".
const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};
// How a payment is marked (Paid is drawn; Pending and Part paid are the same badge in warning).
const PAYMENT = {
  received: { tone: "success", icon: "wallet", key: "pay.paid" },
  pending: { tone: "warning", icon: "clock", key: "pay.pending" },
  partial: { tone: "warning", icon: "clock", key: "pay.partial" },
};

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const ROW = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "14px",
};
const ROW_LABEL = { color: "var(--ink-muted)" };
const ROW_VALUE = { fontWeight: "500", textAlign: "right" };
const CONFIRM_ROW = { display: "flex", alignItems: "center", gap: "10px" };
const CONFIRM_TEXT = { fontSize: "14px" };
const CONFIRM_NOTE = { fontSize: "13px", lineHeight: "1.5", color: "var(--ink-muted)" };
const VISITS = { fontSize: "14px", display: "flex", flexDirection: "column" };
const VISIT = {
  display: "flex",
  gap: "10px",
  padding: "8px 0",
  borderTop: "1px solid var(--line)",
};
const VISIT_DATE = { width: "64px", color: "var(--ink-muted)" };
const VISIT_WORK = { flex: "1" };
const VISIT_AMOUNT = { fontWeight: "600" };
// Not drawn: the failure line, as ARCHITECTURE 10.18 words it for the web (14px, triangle-alert 16).
const FAILED = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
// Not drawn: a still block of the shape of what is loading.
const BLOCK = { borderRadius: "8px", background: "var(--surface-subtle)" };

/** The badge of a job's status: New, In progress, Waiting for parts, Completed. */
export function StatusBadge({ status }) {
  const t = useT();
  const look = STATUS[status];
  if (!look) return null;
  return (
    <WBadge tone={look.tone} icon={look.icon}>
      {t(`status.${status}`)}
    </WBadge>
  );
}

/** The danger badge of a job whose due day has passed. */
export function LateBadge() {
  const t = useT();
  return (
    <Tip text={t("help.status.late")}>
      <WBadge tone="danger" icon="triangle-alert">
        {t("status.late")}
      </WBadge>
    </Tip>
  );
}

/** The badge of how a job was paid, or nothing for a job with no payment. */
export function PaymentBadge({ payment }) {
  const t = useT();
  const look = PAYMENT[payment];
  if (!look) return null;
  return (
    <Tip text={t(PAY_TIP[payment])}>
      <WBadge tone={look.tone} icon={look.icon}>
        {t(look.key)}
      </WBadge>
    </Tip>
  );
}

/** A still block where content is loading (role="status", nothing pulses). */
export function LoadingBlock({ height = 120 }) {
  return <div role="status" aria-busy="true" style={{ ...BLOCK, height: `${height}px` }} />;
}

/** "Could not load this." and a Retry, when a read failed and there is nothing to show. */
export function FailedLine({ onRetry }) {
  const t = useT();
  return (
    <div role="alert" style={FAILED}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={2} />
      {t("err.notLoaded")}
      <WButton variant="secondary" size={32} onClick={onRetry}>
        {t("action.retry")}
      </WButton>
    </div>
  );
}

/** A row of the Money card: the label on the left, the value on the right (14px, 500). */
export function KeyValueRow({ label, children }) {
  return (
    <div style={ROW}>
      <span style={ROW_LABEL}>{label}</span>
      <span style={ROW_VALUE}>{children}</span>
    </div>
  );
}

/** "Sat 18:05": the short weekday and the 24-hour clock of a moment (India time). */
export function weekdayClock(t, at) {
  if (!at) return "";
  const day = new Date(`${istDay(at)}T00:00:00Z`).getUTCDay();
  return `${t(`date.weekdayShort.${WEEKDAYS[day]}`)} ${clock24(at)}`;
}

/**
 * ConfirmedCard({ job })
 * "Confirmed" with its badge, who gave the OK and when, and what it locks (web-raju-job141).
 */
export function ConfirmedCard({ job }) {
  const t = useT();
  const manager = job.confirmed_by ?? "";
  const words = job.assignee
    ? t("w.job.lockNote", { manager, tech: job.assignee })
    : t("w.job.lockNoteNoTech", { manager });
  return (
    <WCard pad="20px" gap="10px">
      <WCardHead
        title={t("status.confirmed")}
        action={
          <WBadge tone="success" icon="shield-check">
            {t("status.confirmed")}
          </WBadge>
        }
      />
      <div style={CONFIRM_ROW}>
        <Avatar name={manager} size={32} />
        <span style={CONFIRM_TEXT}>
          {t("w.job.gaveOk", { name: manager, when: weekdayClock(t, job.confirmed_at) })}
        </span>
      </div>
      <span style={CONFIRM_NOTE}>{words}</span>
    </WCard>
  );
}

/**
 * EarlierVisitsCard({ earlier })
 * The vehicle's earlier jobs of the job page: date, work as said, amount (web-raju-job141).
 */
export function EarlierVisitsCard({ earlier }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <WCard pad="20px" gap="6px">
      <WCardHead title={t("w.job.earlier")} />
      <div style={VISITS}>
        {earlier.map((visit) => (
          <div key={visit.id} style={VISIT}>
            <span style={VISIT_DATE}>{monthDay(lang, visit.at, { short: true })}</span>
            <span style={VISIT_WORK}>
              {visit.work || t("reply.history.job", { n: visit.number })}
            </span>
            <span style={VISIT_AMOUNT}>{visit.amount === 0 ? "—" : money(visit.amount)}</span>
          </div>
        ))}
      </div>
    </WCard>
  );
}
