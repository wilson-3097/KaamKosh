// Small parts other pages share: the payment badge, the loading block and the failure line.

import { loadFailedKey } from "@/api/errors.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";

const PAY_BADGE = {
  received: { tone: "success", icon: "wallet", key: "pay.paid" },
  pending: { tone: "warning", icon: "clock", key: "pay.pending" },
  partial: { tone: "warning", icon: "clock", key: "pay.partial" },
};

/** The mark of how a job was paid: Paid, Pending, or Part paid; nothing for a job with no payment. */
export function PayBadge({ payment }) {
  const t = useT();
  const look = PAY_BADGE[payment];
  if (!look) return null;
  return (
    <WBadge tone={look.tone} icon={look.icon}>
      {t(look.key)}
    </WBadge>
  );
}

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

/** A still block where content is loading (role="status", nothing pulses). */
export function LoadingBlock({ height = 120 }) {
  return <div role="status" aria-busy="true" style={{ ...BLOCK, height: `${height}px` }} />;
}

/** The "could not load" line for the failure (see loadFailedKey) and a Retry, when a read failed and there is nothing to show. */
export function FailedLine({ error, onRetry }) {
  const t = useT();
  return (
    <div role="alert" style={FAILED}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={2} />
      {t(loadFailedKey(error))}
      <WButton variant="secondary" size={32} onClick={onRetry}>
        {t("action.retry")}
      </WButton>
    </div>
  );
}

/** The words under a control that did not work: no network, or try again. */
export function failedWords(error, t) {
  return error?.code === "network" ? t("err.network") : t("err.tryAgain");
}
