// "Cost requests" (en-web-meena-home, en-web-meena-cost): what a technician asked the manager to
// approve, one row each. OK approves; No opens the "Why not?" menu and a reason sends it back.
import { useRef } from "react";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { clock24, money } from "@/lib/format.js";
import { EmptyLine, FailedLine, LoadFailed, LoadingBlock } from "./homeParts.jsx";
import ReasonMenu from "./ReasonMenu.jsx";

const ROW = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "12px 16px",
  padding: "14px 16px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
};
const TEXT = {
  flex: "1 1 320px",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const LINE_1 = { fontSize: "14px", fontWeight: "500" };
const NUMBER = { color: "var(--ink-muted)" };
const LINE_2 = { fontSize: "14px", color: "var(--ink-muted)" };
const AMOUNT = { fontSize: "16px", fontWeight: "600" };
const PAIR = { position: "relative", display: "flex", gap: "8px" };
// en-web-meena-cost: while the reason menu is open the No button carries the focus ring.
const RING = { outline: "2px solid var(--primary)", outlineOffset: "2px" };

/** One request: badge, who asked and what, the amount, and the No / OK pair. */
function CostRequestRow({ request, menuOpen, onMenu, onApprove, onRefuse, busy, failed }) {
  const t = useT();
  const { lang } = useLang();
  const no = useRef(null);
  const job = request.job;
  const what = [job.customer, job.vehicle].filter(Boolean).join(" · ");
  return (
    <>
      <div style={ROW} data-request={request.updateId}>
        <WBadge tone="warning" icon="indian-rupee">
          {t("w.home.cost.badge")}
        </WBadge>
        <div style={TEXT}>
          <span style={LINE_1}>
            <span style={NUMBER}>{job.number}</span>
            {` ${t("w.home.cost.by", { what, name: pickField(lang, request, "author"), time: clock24(request.at) })}`}
          </span>
          <span style={LINE_2}>{`“${pickLine(lang, request.text)}”`}</span>
        </div>
        <span style={AMOUNT}>{money(request.amount ?? 0)}</span>
        <div style={PAIR}>
          <WButton
            ref={no}
            variant="secondary"
            size={32}
            icon="x"
            disabled={busy}
            aria-haspopup="menu"
            aria-expanded={menuOpen ? "true" : "false"}
            style={menuOpen ? RING : undefined}
            onClick={() => onMenu(menuOpen ? null : request.updateId)}
          >
            {t("action.no")}
          </WButton>
          <WButton variant="secondary" size={32} icon="check" disabled={busy} onClick={onApprove}>
            {t("w.home.ok")}
          </WButton>
          <ReasonMenu
            open={menuOpen}
            anchorRef={no}
            onClose={() => onMenu(null)}
            onPick={(reason) => onRefuse(reason)}
          />
        </div>
      </div>
      {failed ? <FailedLine>{failed}</FailedLine> : null}
    </>
  );
}

/**
 * CostRequestsCard({ requests, menuFor, onMenu, onApprove, onRefuse, busy, busyId, failedId, failed })
 * requests: the pending requests (`usePendingCostRequests`). menuFor: the update id whose reason
 * menu is open (or null); onMenu(id | null) opens or closes it. onApprove(id), onRefuse(id, reason).
 * busy: a call is on its way (every button waits). failed: words of a failed call, shown under
 * the row `failedId`. loading / loadFailed / retrying / onRetry: the state of reading the jobs the
 * requests come from (shown only while there are no requests). cardRef: focus target of the card.
 */
export default function CostRequestsCard({
  requests,
  menuFor,
  onMenu,
  onApprove,
  onRefuse,
  busy,
  failedId,
  failed,
  loading = false,
  loadFailed = false,
  retrying = false,
  onRetry,
  cardRef,
}) {
  const t = useT();
  return (
    <WCard overflowVisible ref={cardRef} tabIndex={-1}>
      <WCardHead title={t("w.home.cost.title")} subtitle={t("w.home.cost.sub")} />
      {requests.length === 0 && loading ? <LoadingBlock rows={1} /> : null}
      {requests.length === 0 && !loading && loadFailed ? (
        <LoadFailed onRetry={onRetry} busy={retrying} />
      ) : null}
      {requests.length === 0 && !loading && !loadFailed ? (
        <EmptyLine>{t("w.home.cost.empty")}</EmptyLine>
      ) : null}
      {requests.map((request) => (
        <CostRequestRow
          key={request.updateId}
          request={request}
          menuOpen={menuFor === request.updateId}
          onMenu={onMenu}
          onApprove={() => onApprove(request.updateId)}
          onRefuse={(reason) => onRefuse(request.updateId, reason)}
          busy={busy}
          failed={failedId === request.updateId ? failed : null}
        />
      ))}
    </WCard>
  );
}
