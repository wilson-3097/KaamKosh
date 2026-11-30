// The Updates timeline of the team's web job page, oldest first (en-web-raju-job141: every state it
// draws; the states it leaves out are marked "not drawn").
import { useRef } from "react";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Tip } from "@/components/ts/HelpTip.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { timelineOf } from "@/data/derive.js";
import ReasonMenu from "@/features/home/web/ReasonMenu.jsx";
import { isPartsCost } from "@/features/job/meta.js";
import { PaymentBadge, StatusBadge } from "@/features/job/web/jobParts.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money, whenShort } from "@/lib/format.js";

// One entry: the avatar, the rail down to the next avatar (not on the last entry) and the body.
const ITEM = { position: "relative", display: "flex", gap: "14px", paddingBottom: "20px" };
const RAIL = {
  position: "absolute",
  left: "17px",
  top: "40px",
  bottom: "0",
  width: "2px",
  background: "var(--line)",
};
const BODY = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  paddingTop: "6px",
};
const HEAD = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "8px",
  fontSize: "14px",
};
const AUTHOR = { fontWeight: "600" };
const TIME = { color: "var(--ink-muted)" };
const TEXT = { fontSize: "15px", lineHeight: "1.55" };
const TEXT_REMOVED = {
  fontSize: "15px",
  lineHeight: "1.55",
  textDecoration: "line-through",
  color: "var(--ink-subtle)",
};
const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" };
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "28px",
  padding: "0 10px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
  fontSize: "13px",
};
const CHIP_LABEL = { color: "var(--ink-muted)" };
const CHIP_VALUE = { fontWeight: "500" };
const CHIP_NEW = { fontWeight: "600" };
const CHIP_OLD = { textDecoration: "line-through", color: "var(--ink-subtle)" };
const NOTE_OK = {
  display: "inline-flex",
  alignSelf: "flex-start",
  alignItems: "center",
  gap: "8px",
  padding: "6px 10px",
  borderRadius: "8px",
  background: "var(--success-soft)",
  border: "1px solid var(--success-line)",
  color: "var(--success-text)",
  fontSize: "13px",
  fontWeight: "500",
};
const NOTE_NEUTRAL = {
  ...NOTE_OK,
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
  color: "var(--ink-muted)",
};
// Not drawn: a cost request that waits for the manager, the same note in the warning tone.
const NOTE_WAITING = {
  ...NOTE_OK,
  background: "var(--warning-soft)",
  border: "1px solid var(--warning-line)",
  color: "var(--warning-text)",
};
const META = { fontSize: "13px", color: "var(--ink-muted)" };

/** A field of an update: the muted label and the value (web-raju-job141 FieldChip). */
function Chip({ label, children }) {
  return (
    <span style={CHIP}>
      <span style={CHIP_LABEL}>{label}</span>
      {children}
    </span>
  );
}

function Note({ style, icon, children }) {
  const stroke = style.color;
  return (
    <div style={style}>
      <Icon name={icon} size={14} stroke={stroke} strokeWidth={2} />
      {children}
    </div>
  );
}

/** One entry of the timeline. `last` leaves the rail out. */
function Entry({ last, author, time, children, ...rest }) {
  return (
    <div {...rest} style={ITEM}>
      {last ? null : <span aria-hidden="true" style={RAIL} />}
      <Avatar name={author} size={36} />
      <div style={BODY}>
        <div style={HEAD}>
          <span style={AUTHOR}>{author}</span>
          <span style={TIME}>{time}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/** What the manager answered to a cost request: OK (drawn), waiting, or sent back (not drawn). */
function DecisionNote({ item, now, decide = null }) {
  const t = useT();
  const { lang } = useLang();
  const no = useRef(null);
  if (item.decision === null) {
    return (
      <>
        <Note style={NOTE_WAITING} icon="clock">
          {t("w.job.costWaiting")}
        </Note>
        {decide ? (
          <div style={{ position: "relative", display: "flex", gap: "8px" }}>
            <WButton
              ref={no}
              variant="secondary"
              size={32}
              icon="x"
              disabled={decide.busy}
              aria-haspopup="menu"
              aria-expanded={decide.menuOpen ? "true" : "false"}
              onClick={decide.toggleMenu}
            >
              {t("action.no")}
            </WButton>
            <WButton
              variant="secondary"
              size={32}
              icon="check"
              disabled={decide.busy}
              onClick={decide.approve}
            >
              {t("w.home.ok")}
            </WButton>
            <ReasonMenu
              open={decide.menuOpen}
              anchorRef={no}
              onClose={decide.closeMenu}
              onPick={decide.refuse}
            />
          </div>
        ) : null}
      </>
    );
  }
  const vars = {
    name: item.decided_by ?? "",
    time: item.decided_at ? whenShort(lang, item.decided_at, now) : "",
  };
  if (item.decision === "yes") {
    return (
      <Note style={NOTE_OK} icon="check">
        {t("w.job.costOk", vars)}
      </Note>
    );
  }
  const reason = item.reason ? t(`reason.${item.reason}`) : "";
  return (
    <Note style={NOTE_NEUTRAL} icon="x">
      {reason ? t("w.job.costNoReason", { ...vars, reason }) : t("w.job.costNo", vars)}
    </Note>
  );
}

/** The amount chip of an update: Estimate, Charged (old amount struck), Payment note, Parts cost. */
function AmountChip({ item }) {
  const t = useT();
  const amount = money(item.amount);
  if (isPartsCost(item)) {
    return (
      <Chip label={t("w.job.partsCost")}>
        <span style={CHIP_VALUE}>{amount}</span>
      </Chip>
    );
  }
  if (item.amount_kind === "estimate") {
    return (
      <Chip label={t("reply.fact.estimate")}>
        <span style={CHIP_VALUE}>{amount}</span>
      </Chip>
    );
  }
  if (item.amount_kind === "payment") {
    return (
      <Chip label={t("w.job.paymentNote")}>
        <span style={CHIP_VALUE}>{amount}</span>
      </Chip>
    );
  }
  const corrected = item.old_amount !== null && item.old_amount !== undefined;
  return (
    <Chip label={item.amount_kind === "total" ? t("w.job.total") : t("w.job.charged")}>
      {corrected ? (
        <>
          <span style={CHIP_OLD}>{money(item.old_amount)}</span>
          <Icon name="chevron-right" size={12} stroke="var(--ink-muted)" strokeWidth={1.75} />
          <span style={CHIP_NEW}>{amount}</span>
        </>
      ) : (
        <span style={CHIP_NEW}>{amount}</span>
      )}
    </Chip>
  );
}

/** An update of the API: a said sentence, its fields, the badges and the notes under them. */
function UpdateEntry({ item, detail, last, now, decider }) {
  const t = useT();
  const { lang } = useLang();
  const removed = Boolean(item.deleted_at);
  const partsCost = isPartsCost(item);
  const words = partsCost
    ? pickLine(lang, item.said)
    : pickLine(lang, item.text) || item.transcript;
  const time = whenShort(lang, item.at, now);

  if (removed) {
    return (
      <Entry last={last} author={item.author} time={time} data-update={item.id} data-removed="">
        {words ? <span style={TEXT_REMOVED}>{`“${words}”`}</span> : null}
        <div style={CHIPS}>
          <WBadge tone="neutral" icon="x">
            {t("status.removed")}
          </WBadge>
        </div>
        <span style={META}>
          {t("w.job.removedBy", {
            name: item.deleted_by ?? "",
            time: item.deleted_at ? whenShort(lang, item.deleted_at, now) : "",
          })}
        </span>
      </Entry>
    );
  }

  const hasAmount = item.amount !== null && item.amount !== undefined;
  const pending = item.kind === "cost_request" && item.decision === null;
  const decided = item.kind === "cost_request";
  const corrected = hasAmount && item.old_amount !== null && item.old_amount !== undefined;
  const change = (detail.changes ?? []).find(
    (c) => c.update_id === item.id && c.field === "amount",
  );
  const paymentNote = item.amount_kind === "payment" || (!hasAmount && item.payment && !partsCost);
  const hasChips =
    item.diagnosis ||
    item.needs ||
    item.work_done ||
    hasAmount ||
    item.status ||
    item.payment ||
    pending;

  return (
    <Entry
      last={last}
      author={item.author}
      time={time}
      data-update={item.id}
      data-cost-request={item.kind === "cost_request" ? item.id : undefined}
    >
      {words ? <span style={TEXT}>{`“${words}”`}</span> : null}
      {hasChips ? (
        <div style={CHIPS}>
          {item.diagnosis ? (
            <Chip label={t("reply.fact.finding")}>
              <span style={CHIP_VALUE}>{item.diagnosis}</span>
            </Chip>
          ) : null}
          {item.needs ? (
            <Chip label={t("reply.fact.need")}>
              <span style={CHIP_VALUE}>{item.needs}</span>
            </Chip>
          ) : null}
          {item.work_done ? (
            <Chip label={t("reply.fact.work")}>
              <span style={CHIP_VALUE}>{item.work_done}</span>
            </Chip>
          ) : null}
          {hasAmount ? <AmountChip item={item} /> : null}
          {pending ? (
            <Tip text={t("help.cost")}>
              <WBadge tone="warning" icon="indian-rupee">
                {t("w.job.costRequest")}
              </WBadge>
            </Tip>
          ) : null}
          {item.status ? <StatusBadge status={item.status} /> : null}
          {item.payment ? <PaymentBadge payment={item.payment} /> : null}
        </div>
      ) : null}
      {decided ? (
        <DecisionNote item={item} now={now} decide={pending ? (decider?.(item) ?? null) : null} />
      ) : null}
      {corrected ? (
        <Note style={NOTE_NEUTRAL} icon="pencil">
          {t("w.job.amountChanged", {
            name: item.changed_by ?? change?.by ?? item.author,
            time: whenShort(lang, change?.at ?? item.at, now),
          })}
        </Note>
      ) : null}
      {paymentNote ? <span style={META}>{t("w.job.paymentNever")}</span> : null}
    </Entry>
  );
}

/**
 * WebTimeline({ detail, showRemoved, now, decider })
 * decider(item): for a manager, the Approve / No handlers of a waiting cost request (null for no buttons).
 * The updates of a JobDetail, oldest first, then the manager's confirmation when there is one. The
 * "Opened the job card" entry of timelineOf() is not drawn on the web (the complaint card above
 * the timeline says when the job was opened).
 */
export default function WebTimeline({ detail, showRemoved = true, now, decider = null }) {
  const t = useT();
  const { lang } = useLang();
  const items = timelineOf(detail, { showRemoved }).filter((item) => item.kind !== "opened");
  return items.map((item, index) => {
    const last = index === items.length - 1;
    if (item.kind === "confirmed") {
      return (
        <Entry
          key={item.id}
          last={last}
          author={item.by ?? ""}
          time={item.at ? whenShort(lang, item.at, now) : ""}
          data-update="confirmed"
        >
          <div style={CHIPS}>
            <WBadge tone="success" icon="shield-check">
              {t("status.confirmed")}
            </WBadge>
            <WBadge tone="success" icon="shield-check">
              {t("stamp.employer")}
            </WBadge>
          </div>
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
        decider={decider}
      />
    );
  });
}
