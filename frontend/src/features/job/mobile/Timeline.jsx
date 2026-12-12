// The updates of a team's job on the phone, oldest first (raju-job141: every state it draws, and
// meena-job137: the pending cost request).
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MNote } from "@/components/ts/m/MNote.jsx";
import { timelineOf } from "@/data/derive.js";
import { isPartsCost } from "@/features/job/meta.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, whenShort } from "@/lib/format.js";
import { CHIP } from "./JobRows.jsx";

// raju-job141: one entry. The rail runs down to the next dot and is left out of the last entry.
const ITEM = { position: "relative", display: "flex", gap: "14px", paddingBottom: "12px" };
const RAIL = {
  position: "absolute",
  left: "9px",
  top: "24px",
  bottom: "-6px",
  width: "2px",
  background: "var(--line-a)",
};
const DOT = {
  flex: "none",
  width: "20px",
  height: "20px",
  marginTop: "1px",
  borderRadius: "999px",
  background: "var(--neem)",
  border: "5px solid var(--neem-soft)",
  boxSizing: "border-box",
};
// A removed update: the same dot with a grey ring.
const DOT_REMOVED = { ...DOT, background: "var(--ink-subtle)", border: "5px solid var(--paper)" };
const BODY = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const HEAD = { display: "flex", gap: "8px", fontSize: "14px" };
const AUTHOR = { fontWeight: "600" };
const TIME = { color: "var(--ink-muted)" };
const TEXT = { fontSize: "15px", lineHeight: "1.45" };
const TEXT_REMOVED = {
  fontSize: "15px",
  lineHeight: "1.45",
  textDecoration: "line-through",
  color: "var(--ink-subtle)",
};
const META = { fontSize: "14px", color: "var(--ink-muted)" };
const AMOUNT_ROW = { display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" };
const AMOUNT_OLD = { textDecoration: "line-through", color: "var(--ink-subtle)" };
const AMOUNT_NEW = { fontWeight: "600" };
const BADGES = { display: "flex", flexWrap: "wrap", gap: "6px" };
// meena-home's cost request card: the pair of buttons shares the width.
const DECIDE = { display: "flex", gap: "10px" };

// The status badge as drawn: tone and icon; the word is the strings key "status.<status>".
const STATUS = {
  new: { tone: "info", icon: "plus" },
  in_progress: { tone: "primary", icon: "wrench" },
  waiting_parts: { tone: "warning", icon: "package" },
  completed: { tone: "success", icon: "check" },
};
// Paid is drawn; Pending and Part paid are not (the same badge in the warning tone).
const PAYMENT = {
  received: { tone: "success", icon: "wallet", key: "pay.paid" },
  pending: { tone: "warning", icon: "clock", key: "pay.pending" },
  partial: { tone: "warning", icon: "clock", key: "pay.partial" },
};

function StatusBadge({ status }) {
  const t = useT();
  const look = STATUS[status];
  if (!look) return null;
  return (
    <MBadge style={CHIP} tone={look.tone} icon={look.icon}>
      {t(`status.${status}`)}
    </MBadge>
  );
}

/** One entry: the dot, the rail (not on the last entry), the head line and the parts. */
function Entry({ last, removed = false, author, time, children, ...rest }) {
  return (
    <div {...rest} style={ITEM}>
      {last ? null : <span aria-hidden="true" style={RAIL} />}
      <span aria-hidden="true" style={removed ? DOT_REMOVED : DOT} />
      <div style={BODY}>
        <div style={HEAD}>
          {author ? <span style={AUTHOR}>{author}</span> : null}
          {time ? <span style={TIME}>{time}</span> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

/** The failure line of a decision: no network, or the server said no. */
export function DecideError({ error }) {
  const t = useT();
  const offline = error?.code === "network";
  return (
    <MErrorLine icon={offline ? "wifi-off" : "triangle-alert"}>
      {offline ? t("reply.network") : t("err.tryAgain")}
    </MErrorLine>
  );
}

/** The manager's No and OK of a cost request that waits for an answer (as on meena-home). */
function Decide({ item, busy, error, onApprove, onSendBack }) {
  const t = useT();
  return (
    <>
      <div style={DECIDE}>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="x"
          busy={busy}
          onClick={() => onSendBack?.(item)}
        >
          {t("action.no")}
        </MButton>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="check"
          busy={busy}
          onClick={() => onApprove?.(item)}
        >
          {t("m.shop.cost.ok")}
        </MButton>
      </div>
      {error ? <DecideError error={error} /> : null}
    </>
  );
}

/** What the manager answered to a cost request: OK (drawn), or sent back with the reason. */
function DecisionNote({ item, now }) {
  const t = useT();
  const { lang } = useLang();
  const vars = {
    name: item.decided_by ?? "",
    time: item.decided_at ? whenShort(lang, item.decided_at, now) : "",
  };
  if (item.decision === "yes") {
    return (
      <MNote tone="success" icon="check">
        {t("m.shop.timeline.costOk", vars)}
      </MNote>
    );
  }
  const reason = item.reason ? t(`reason.${item.reason}`) : "";
  return (
    <MNote tone="danger" icon="x">
      {reason
        ? t("m.shop.timeline.costNoReason", { ...vars, reason })
        : t("m.shop.timeline.costNo", vars)}
    </MNote>
  );
}

/** An update of the API: raju-job141 entries 2 to 5 and meena-job137's pending request. */
function UpdateEntry({ item, detail, last, now, canDecide, busy, error, onApprove, onSendBack }) {
  const t = useT();
  const { lang } = useLang();
  const { job, changes = [] } = detail;
  const removed = Boolean(item.deleted_at);
  const partsCost = isPartsCost(item);
  const pending = item.kind === "cost_request" && item.decision === null && !removed;
  const decided = item.kind === "cost_request" && item.decision !== null && !removed;
  const hasAmount = item.amount !== null && item.amount !== undefined;
  const words = partsCost
    ? pickLine(lang, item.said)
    : pickLine(lang, item.text) || item.transcript;
  const time = whenShort(lang, item.at, now);

  if (removed) {
    return (
      <Entry
        last={last}
        removed
        author={item.author}
        time={time}
        data-update={item.id}
        data-removed=""
      >
        {words ? <span style={TEXT_REMOVED}>{`“${words}”`}</span> : null}
        <div style={BADGES}>
          <MBadge style={CHIP} tone="neutral" icon="x">
            {t("status.removed")}
          </MBadge>
        </div>
        <span style={META}>
          {t("m.shop.timeline.removedBy", {
            name: item.deleted_by ?? "",
            time: whenShort(lang, item.deleted_at, now),
          })}
        </span>
      </Entry>
    );
  }

  const change = changes.find((c) => c.update_id === item.id && c.field === "amount");
  const corrected = hasAmount && item.old_amount !== null && item.old_amount !== undefined;
  // A payment tap (no sentence) and a payment said in words both leave the total alone.
  const paymentNote =
    item.amount_kind === "payment" || (!hasAmount && Boolean(item.payment) && !partsCost);

  let meta = null;
  if (partsCost && hasAmount) {
    meta = t("m.shop.timeline.partsCost", { amount: money(item.amount) });
  } else if (item.amount_kind === "estimate" && hasAmount && !pending) {
    meta = t("m.shop.timeline.estimate", { amount: money(item.amount) });
  } else if (paymentNote) {
    meta = t("m.shop.timeline.payment", { amount: money(job.total) });
  }
  const showAmount =
    hasAmount && (item.amount_kind === "charged" || item.amount_kind === "total") && !partsCost;
  const amountLabel =
    item.amount_kind === "total" ? t("m.shop.field.total") : t("m.shop.timeline.charged");
  const payment = PAYMENT[item.payment];

  return (
    <Entry
      last={last}
      author={item.author}
      time={time}
      data-update={item.id}
      data-cost-request={item.kind === "cost_request" ? item.id : undefined}
      data-decision={decided ? item.decision : undefined}
    >
      {words ? <span style={TEXT}>{`“${words}”`}</span> : null}
      {meta ? <span style={META}>{meta}</span> : null}
      {showAmount ? (
        <span style={AMOUNT_ROW}>
          <span style={TIME}>{amountLabel}</span>
          {corrected ? (
            <>
              <span style={AMOUNT_OLD}>{money(item.old_amount)}</span>
              <Icon name="chevron-right" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
            </>
          ) : null}
          <span style={AMOUNT_NEW}>{money(item.amount)}</span>
        </span>
      ) : null}
      {pending || item.status || payment ? (
        <div style={BADGES}>
          {pending ? (
            <Tip text={t("help.cost")}>
              <MBadge style={CHIP} tone="warning" icon="indian-rupee">
                {t("m.shop.costRequest")}
              </MBadge>
            </Tip>
          ) : (
            <>
              {item.status ? <StatusBadge status={item.status} /> : null}
              {payment ? (
                <MBadge style={CHIP} tone={payment.tone} icon={payment.icon}>
                  {t(payment.key)}
                </MBadge>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      {pending && canDecide ? (
        <Decide
          item={item}
          busy={busy}
          error={error}
          onApprove={onApprove}
          onSendBack={onSendBack}
        />
      ) : null}
      {decided ? <DecisionNote item={item} now={now} /> : null}
      {corrected ? (
        <MNote tone="neutral" icon="pencil">
          {t("m.shop.timeline.changedBy", {
            name: item.changed_by ?? change?.by ?? item.author,
            time: whenShort(lang, change?.at ?? item.at, now),
          })}
        </MNote>
      ) : null}
    </Entry>
  );
}

/**
 * Every update of the job, oldest first: "Opened the job card" first (the API has no such row, so
 * it is made from the job: no author, the time of the first update), the manager's confirmation
 * last. `canDecide` (the manager) puts No and OK under a cost request that waits.
 */
export default function Timeline({
  detail,
  now,
  canDecide = false,
  busyId = null,
  error = null,
  errorId = null,
  onApprove,
  onSendBack,
}) {
  const t = useT();
  const { lang } = useLang();
  const items = timelineOf(detail, { showRemoved: true });
  return items.map((item, index) => {
    const last = index === items.length - 1;
    if (item.kind === "opened") {
      return (
        <Entry
          key={item.id}
          last={last}
          time={item.at ? whenShort(lang, item.at, now) : ""}
          data-update="opened"
        >
          <span style={TEXT}>{t("m.shop.timeline.opened")}</span>
          <div style={BADGES}>
            <StatusBadge status="new" />
          </div>
        </Entry>
      );
    }
    if (item.kind === "confirmed") {
      return (
        <Entry
          key={item.id}
          last={last}
          author={item.by}
          time={item.at ? whenShort(lang, item.at, now) : ""}
          data-update="confirmed"
        >
          <div style={BADGES}>
            <MBadge style={CHIP} tone="success" icon="shield-check">
              {t("status.confirmed")}
            </MBadge>
            <MBadge style={CHIP} tone="success" icon="shield-check">
              {t("stamp.employer")}
            </MBadge>
          </div>
          <span style={META}>{t("m.shop.timeline.locked", { name: item.by ?? "" })}</span>
        </Entry>
      );
    }
    return (
      <UpdateEntry
        key={item.id}
        item={item}
        detail={detail}
        last={last}
        now={now}
        canDecide={canDecide}
        busy={busyId === item.id}
        error={errorId === item.id ? error : null}
        onApprove={onApprove}
        onSendBack={onSendBack}
      />
    );
  });
}
