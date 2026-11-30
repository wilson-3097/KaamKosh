// Parts that only the solo worker's phone pages draw (so they are not in the kit): the day card,
// the job row, the empty panel, the pending job card, the payment icon and
// the still blocks of a loading page. Styles are lifted from en-imran-jobs, en-empty-jobs,
// en-imran-job and en-imran-pending.

import { Link } from "react-router-dom";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { SERIF, TONE } from "@/components/ts/tokens.js";
import { owedOf } from "@/data/derive.js";
import { PAY_TIP } from "@/features/jobs/payTip.js";
import { usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import ProfitLine from "../ProfitLine.jsx";

// en-imran-jobs: the day heading of a card.
const DAY_HEAD = { fontSize: "16px", fontWeight: "600", color: "var(--ink-muted)" };
// en-imran-jobs: the first row of a card, and the rows after it (the same with a top rule).
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 0",
  textDecoration: "none",
  color: "var(--ink)",
};
const ROW_NEXT = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 0",
  borderTop: "1px solid var(--line)",
  textDecoration: "none",
  color: "var(--ink)",
};
// Not drawn: the row of the job that was just saved, while its reply is open.
const ROW_SAVED = {
  background: "var(--primary-soft)",
  margin: "0 -8px",
  padding: "12px 8px",
  borderRadius: "8px",
};
const ROW_TEXT = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const ROW_TITLE = { fontSize: "16px", fontWeight: "600" };
const ROW_WORK = {
  fontSize: "16px",
  color: "var(--ink-muted)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
const ROW_SIDE = { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" };
// The amount with its payment icon right beside it (owner, 30 Nov: icons, not word badges).
const ROW_MONEY = { display: "inline-flex", alignItems: "center", gap: "6px" };
const ROW_AMOUNT = {
  fontSize: "17px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
};

// en-empty-jobs.
const EMPTY_PANEL = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "16px",
  padding: "32px 24px",
  borderRadius: "16px",
  background: "var(--primary-mist)",
  textAlign: "center",
};
const EMPTY_DISC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "72px",
  height: "72px",
  borderRadius: "999px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
};
const EMPTY_TITLE = {
  fontFamily: SERIF,
  fontSize: "32px",
  lineHeight: "36px",
  color: "var(--ink-display)",
};
const EMPTY_LINE = {
  margin: "0",
  fontSize: "17px",
  lineHeight: "1.5",
  color: "var(--ink-muted)",
};

// en-imran-pending: the top row of a pending card and its three lines.
const PENDING_TOP = { display: "flex", alignItems: "flex-start", gap: "12px" };
const PENDING_NAME = { fontSize: "17px", fontWeight: "600" };
const PENDING_LINE = { fontSize: "15px", color: "var(--ink-muted)" };
// Mark received is the card's one action; Remind is an icon beside it.
const PENDING_ACTIONS = { display: "flex", alignItems: "center", gap: "8px" };
const ICON_48 = {
  width: "48px",
  height: "48px",
  margin: "0",
  flex: "none",
  boxSizing: "border-box",
  border: "1px solid var(--line)",
  borderRadius: "8px",
};

// Not drawn: three still blocks in the place of a list that is loading (10.18).
const BLOCKS = { display: "flex", flexDirection: "column", gap: "12px" };
const BLOCK = { height: "112px", borderRadius: "8px", background: "var(--surface-subtle)" };
// Not drawn: the failed list (10.18) and the quiet line of an empty list.
const FAILED = { display: "flex", flexDirection: "column", gap: "12px" };
const QUIET = { margin: "0", fontSize: "16px", color: "var(--ink-muted)" };

// The payment of a job as a small icon: a filled check (paid), a clock (pending), a half-filled disc (part paid).
const PAY_ICON = {
  received: { key: "pay.paid", tone: "success" },
  pending: { key: "pay.pending", tone: "warning" },
  partial: { key: "pay.partial", tone: "warning" },
};
const DISC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: "999px",
  boxSizing: "border-box",
};

/**
 * The payment state a job shows: the one said, else "pending" for a job that is owed (a bill with nothing said about
 * payment still counts in Pending money, so it gets the same clock). A technician's job has neither.
 */
export const payOf = (job) => job?.payment ?? (job?.owed ? "pending" : null);

/** The payment icon of a job, named for screen readers ("Paid", "Pending", "Part paid"); nothing without a payment. */
export function PayIcon({ payment, size = 16 }) {
  const t = useT();
  const spec = PAY_ICON[payment];
  if (!spec) return null;
  const color = TONE[spec.tone].text;
  const label = t(spec.key);
  const box = { ...DISC, width: `${size}px`, height: `${size}px` };
  let glyph;
  if (payment === "received")
    glyph = (
      <span style={{ ...box, background: color }}>
        <Icon name="check" size={size - 5} stroke="var(--surface)" strokeWidth={3} />
      </span>
    );
  else if (payment === "pending")
    glyph = <Icon name="clock" size={size} stroke={color} strokeWidth={2.25} />;
  else
    glyph = (
      <span
        style={{
          ...box,
          border: `2px solid ${color}`,
          background: `linear-gradient(90deg, ${color} 50%, transparent 50%)`,
        }}
      />
    );
  return (
    <Tip text={t(PAY_TIP[payment])} role="img" aria-label={label} data-pay={payment}>
      {glyph}
    </Tip>
  );
}

/** One day: its heading and the rows under it (en-imran-jobs). */
export function DayCard({ label, children }) {
  return (
    <MCard pad="16" gap="4">
      {label ? <div style={DAY_HEAD}>{label}</div> : null}
      {children}
    </MCard>
  );
}

/** One job of the list: customer, the work line, the amount and its payment icon. Opens the job. */
export function JobRow({ job, first = false, saved = false }) {
  const t = useT();
  const pick = usePick();
  const work = pick.line(job.work);
  const showAmount = job.total > 0 || job.payment;
  const look = first ? ROW : ROW_NEXT;
  return (
    <Link
      to={`/jobs/${job.id}`}
      data-job={job.id}
      data-saved={saved ? "true" : undefined}
      style={saved ? { ...look, ...ROW_SAVED } : look}
    >
      <div style={ROW_TEXT}>
        <span style={ROW_TITLE}>{job.customer || t("reply.noCustomer")}</span>
        {work ? <span style={ROW_WORK}>{work}</span> : null}
      </div>
      <div style={ROW_SIDE}>
        {showAmount ? (
          <span style={ROW_MONEY}>
            <span style={ROW_AMOUNT}>{money(job.total)}</span>
            <PayIcon payment={payOf(job)} />
          </span>
        ) : (
          <PayIcon payment={payOf(job)} />
        )}
        <ProfitLine job={job} />
      </div>
    </Link>
  );
}

/** Nothing saved yet (en-empty-jobs). */
export function EmptyStatePanel() {
  const t = useT();
  return (
    <div style={EMPTY_PANEL} data-part="empty">
      <span style={EMPTY_DISC}>
        <Icon name="mic" size={32} stroke="var(--primary-text)" strokeWidth={1.75} />
      </span>
      <div style={EMPTY_TITLE}>{t("m.solo.emptyTitle")}</div>
      <p style={EMPTY_LINE}>{t("m.solo.emptyLine")}</p>
    </div>
  );
}

/** A pending job and its Mark received button (en-imran-pending). */
export function PendingJobCard({ job, title, dateText, busy, disabled, onPaid, onRemind }) {
  const t = useT();
  const pick = usePick();
  return (
    <MCard pad="16" gap="12" data-job={job.id}>
      <div style={PENDING_TOP}>
        <div style={ROW_TEXT}>
          <span style={PENDING_NAME}>{title}</span>
          <span style={PENDING_LINE}>{pick.line(job.work)}</span>
          <span style={PENDING_LINE}>{dateText}</span>
        </div>
        <span style={ROW_AMOUNT}>{money(owedOf(job))}</span>
      </div>
      <div style={PENDING_ACTIONS}>
        <MButton
          variant="secondary"
          size="48"
          icon="check"
          flex
          busy={busy}
          disabled={disabled}
          onClick={() => onPaid(job.id)}
        >
          {t("m.solo.markReceived")}
        </MButton>
        {onRemind ? (
          <MIconButton
            icon="clock"
            label={t("gap.home.remind")}
            title={t("gap.home.remind")}
            onClick={() => onRemind(job.id)}
            style={ICON_48}
          />
        ) : null}
      </div>
    </MCard>
  );
}

/** Still blocks while a page loads. */
export function LoadingBlocks({ count = 3 }) {
  return (
    <div role="status" aria-busy="true" style={BLOCKS}>
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed number of identical blocks
        <div key={i} style={BLOCK} />
      ))}
    </div>
  );
}

/** The page could not be read: the error line and Retry. */
export function LoadFailed({ error, onRetry }) {
  const t = useT();
  const network = error?.code === "network";
  return (
    <div style={FAILED}>
      <MErrorLine icon={network ? "wifi-off" : "triangle-alert"}>
        {network ? t("err.network") : t("err.notLoaded")}
      </MErrorLine>
      <MButton variant="secondary" size="56" onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </div>
  );
}

/** One quiet line in the place of an empty list. */
export function QuietLine({ children }) {
  return <p style={QUIET}>{children}</p>;
}
