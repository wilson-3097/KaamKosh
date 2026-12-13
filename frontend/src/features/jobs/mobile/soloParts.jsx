// Parts that only the solo worker's phone pages draw (so they are not in the kit): the day card,
// the job row, the empty panel, the pending job card, the payment icon and
// the still blocks of a loading page. Styles are lifted from en-imran-jobs, en-empty-jobs,
// en-imran-job and en-imran-pending.

import { loadFailedKey } from "@/api/errors.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { DISPLAY, TONE } from "@/components/ts/tokens.js";
import { owedOf } from "@/data/derive.js";
import { usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

const ROW_TEXT = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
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
  fontFamily: DISPLAY,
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
const PENDING_CARD = { borderRadius: "var(--r-card)", border: "1px solid var(--line-a)" };
const PENDING_BTN = { borderRadius: "var(--r-card-inner)" };
// Mark received is the card's one action; Remind is an icon beside it.
const PENDING_ACTIONS = { display: "flex", alignItems: "center", gap: "8px" };
const ICON_48 = {
  width: "48px",
  height: "48px",
  margin: "0",
  flex: "none",
  boxSizing: "border-box",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card-inner)",
};

// Not drawn: three still blocks in the place of a list that is loading (10.18).
const BLOCKS = { display: "flex", flexDirection: "column", gap: "12px" };
const BLOCK = {
  height: "112px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  animation: "kk-fade-in 160ms var(--ease-out) 150ms backwards", // no flash on a fast load
};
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
    <span
      role="img"
      aria-label={label}
      data-pay={payment}
      style={{ display: "inline-flex", flex: "none" }}
    >
      {glyph}
    </span>
  );
}

/** Nothing saved yet: the title and the example. The hold-to-speak bar is the page's dock. */
export function EmptyStatePanel() {
  const t = useT();
  return (
    <div style={EMPTY_PANEL} data-part="empty">
      <span style={EMPTY_DISC}>
        <Icon name="mic" size={32} stroke="var(--primary-text)" strokeWidth={1.75} />
      </span>
      <div style={EMPTY_TITLE}>{t("r3.jobs.emptyTitle")}</div>
      <p style={EMPTY_LINE}>{t("r3.jobs.emptyHint")}</p>
    </div>
  );
}

/** A pending job and its Mark received button (en-imran-pending). */
export function PendingJobCard({ job, title, dateText, busy, disabled, onPaid, onRemind }) {
  const t = useT();
  const pick = usePick();
  return (
    <MCard pad="16" gap="12" data-job={job.id} style={PENDING_CARD}>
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
          style={PENDING_BTN}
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
        {t(loadFailedKey(error))}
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
