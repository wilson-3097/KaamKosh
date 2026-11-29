// The parts only the manager's phone Home draws besides the gap design's (gapParts.jsx): the cost
// request card (lifted from en-meena-home), the loading blocks and the failed-read line.
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { useT } from "@/i18n/index.jsx";

const ROW_TITLE = { fontSize: "17px", fontWeight: "600" };
const MUTED = { color: "var(--ink-muted)" };
const ROW_SUB = { fontSize: "16px", color: "var(--ink-muted)" };

/** A failed save is said in one red line; nothing was changed. */
function SaveFailed({ failed }) {
  const t = useT();
  if (!failed) return null;
  return <MErrorLine>{t(failed === "network" ? "err.network" : "err.tryAgain")}</MErrorLine>;
}

const BADGE_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const QUOTE = { fontSize: "17px", lineHeight: "1.45" };
const BUTTONS = { display: "flex", gap: "10px" };

/**
 * A cost request that waits for an answer. `No` opens the job with the reason sheet (router
 * state), `OK` approves it here.
 */
export function CostRequestCard({ request, busy, disabled, failed, onApprove }) {
  const t = useT();
  return (
    <MCard pad="16" gap="10" data-part="cost-request" data-update={request.updateId}>
      <div style={BADGE_ROW}>
        <MBadge tone="warning" icon="indian-rupee">
          {t("m.home.costRequest")}
        </MBadge>
      </div>
      <span style={ROW_TITLE}>
        <span style={MUTED}>{request.number}</span>
        {request.title ? ` ${request.title}` : ""}
      </span>
      {request.said ? <span style={QUOTE}>{`“${request.said}”`}</span> : null}
      <span style={ROW_SUB}>{request.meta}</span>
      <div style={BUTTONS}>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="x"
          to={`/jobs/${request.jobId}`}
          state={{ decide: request.updateId, from: "home" }}
        >
          {t("action.no")}
        </MButton>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="check"
          busy={busy}
          disabled={disabled}
          onClick={onApprove}
        >
          {t("m.home.ok")}
        </MButton>
      </div>
      <SaveFailed failed={failed} />
    </MCard>
  );
}

/** A page that is still loading: still blocks in the shape of the content (no word is drawn for it). */
export function Loading() {
  const block = { height: "120px", borderRadius: "8px", background: "var(--surface-subtle)" };
  return (
    <div
      role="status"
      aria-busy="true"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      <div style={block} />
      <div style={block} />
      <div style={block} />
    </div>
  );
}

/** A read that failed: the red line and a Retry that asks again. */
export function LoadFailed({ onRetry, busy = false }) {
  const t = useT();
  return (
    <>
      <MErrorLine>{t("err.notLoaded")}</MErrorLine>
      <MButton variant="secondary" size="48" busy={busy} onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </>
  );
}
