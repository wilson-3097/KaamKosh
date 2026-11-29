// The job page as a form on the phone (en-gap-job-form): the people/due/complaint rows, the Bill
// card, Send bill / Remind, Confirm, the Changes log and Remove. Lifted from the artboard; the
// numbers are the API's (see `job`, `items`, `log` of api.job). A thing the API does not send is
// not drawn: no discount without items, no advance date.

import { useMutation } from "@tanstack/react-query";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useConfirmJob } from "@/data/mutations.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { breakdownModel } from "@/lib/breakdown.js";
import {
  clock24,
  dayDiff,
  dayLabel,
  dueLabel,
  money,
  monthDay,
  weekdayDate,
} from "@/lib/format.js";
import { isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";

const CARD = { border: "1px solid var(--line)", borderRadius: "12px", padding: "0 16px" };
const FIELD_ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 0",
  fontSize: "16px",
};
const FIELD_LABEL = { flex: "none", width: "92px", color: "var(--ink-muted)" };
const FIELD_VALUE = { flex: "1", fontWeight: "500" };
const NO_MARGIN = { margin: "0" };

/** `{ key, label, value, onEdit?, editLabel? }[]` as the rows of the With / Due / Complaint card. */
export function FieldCard({ rows }) {
  if (rows.length === 0) return null;
  return (
    <div style={CARD}>
      {rows.map((row, index) => (
        <div
          key={row.key}
          data-field={row.key}
          style={index === 0 ? FIELD_ROW : { ...FIELD_ROW, borderTop: "1px solid var(--line)" }}
        >
          <span style={FIELD_LABEL}>{row.label}</span>
          <span style={FIELD_VALUE}>{row.value}</span>
          {row.onEdit ? (
            <MIconButton label={row.editLabel} onClick={row.onEdit} style={NO_MARGIN} />
          ) : null}
        </div>
      ))}
    </div>
  );
}

// The bill card.
const BILL = { border: "1px solid var(--line)", borderRadius: "12px", padding: "6px 16px 10px" };
const BILL_HEAD = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "6px 0",
};
const BILL_ROW = {
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "16px",
};
const AMOUNT = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const BIG = { fontWeight: "600", fontSize: "18px" };

function BillRow({ label, value, kind, style }) {
  return (
    <div data-row={kind} style={{ ...BILL_ROW, ...style }}>
      <span>{label}</span>
      {value === undefined ? null : <span style={AMOUNT}>{value}</span>}
    </div>
  );
}

const BD_ROW = {
  display: "grid",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "16px",
};

/** The tasks with what each was charged and what it cost, then a Total row (the Charged column only when said). */
function BreakdownRows({ model, total }) {
  const t = useT();
  const cols = model.hasCharged ? "1fr auto auto" : "1fr auto";
  const cell = (key, node, right = true) => (
    <span key={key} style={right ? AMOUNT : undefined}>
      {node}
    </span>
  );
  const dash = (value) => (value === null ? "–" : money(value));
  const line = (kind, task, charged, cost, style) => (
    <div data-row={kind} style={{ ...BD_ROW, gridTemplateColumns: cols, ...style }}>
      {cell("task", task, false)}
      {model.hasCharged ? cell("charged", charged) : null}
      {cell("cost", cost)}
    </div>
  );
  return (
    <div data-part="breakdown">
      {line("bd-head", t("bd.task"), t("bd.charged"), t("bd.cost"), {
        color: "var(--ink-muted)",
        fontSize: "14px",
      })}
      {model.rows.map((row) => (
        <div key={row.task}>{line("bd-task", row.task, dash(row.charged), dash(row.cost))}</div>
      ))}
      {line("bd-total", t("bd.total"), money(total ?? model.charged ?? 0), money(model.cost), {
        fontWeight: "600",
      })}
    </div>
  );
}

/**
 * The money of the job: item lines, subtotal and discount (only when the API worked a discount
 * out), total, advance, what else was received, and the balance due. Nothing when there is no
 * item and no total.
 */
export function BillCard({ detail }) {
  const t = useT();
  const { job, items = [], items_total: itemsTotal, cost_items: costItems = [] } = detail;
  const breakdown = breakdownModel(detail);
  const estimateOnly = job.amount_kind === "estimate" && job.estimate;
  if (items.length === 0 && !(job.total > 0) && !estimateOnly && !(job.cost > 0)) return null;
  const received = Math.max(0, (job.paid ?? 0) - (job.advance ?? 0));
  const count = items.length;
  return (
    <div style={BILL} data-part="bill">
      <div style={BILL_HEAD}>
        <span style={{ fontSize: "17px", fontWeight: "600" }}>{t("gap.pm.bill")}</span>
        {count > 0 ? (
          <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>
            {count === 1 ? t("gap.pm.items.one") : t("gap.pm.items", { n: count })}
          </span>
        ) : null}
      </div>
      {breakdown.show ? (
        <BreakdownRows model={breakdown} total={job.total > 0 ? job.total : null} />
      ) : (
        items.map((item) => (
          <BillRow key={item.id} kind="item" label={item.description} value={money(item.amount)} />
        ))
      )}
      {job.discount != null ? (
        <>
          <BillRow
            kind="subtotal"
            label={t("gap.pm.subtotal")}
            value={money(itemsTotal)}
            style={{ color: "var(--ink-muted)" }}
          />
          <BillRow
            kind="discount"
            label={t("gap.pm.discount")}
            value={`− ${money(job.discount)}`}
            style={{ color: "var(--trend-up)" }}
          />
        </>
      ) : null}
      {estimateOnly ? (
        <BillRow
          kind="estimate"
          label={t("gap.pm.estimate", { amount: money(job.estimate.amount) })}
          style={{ color: "var(--ink-muted)" }}
        />
      ) : null}
      {job.total > 0 ? (
        <BillRow kind="total" label={t("gap.pm.total")} value={money(job.total)} style={BIG} />
      ) : null}
      {job.advance > 0 ? (
        <BillRow
          kind="advance"
          label={t("gap.pm.advance")}
          value={`− ${money(job.advance)}`}
          style={{ color: "var(--ink-muted)" }}
        />
      ) : null}
      {received > 0 ? (
        <BillRow
          kind="received"
          label={t("gap.pm.received")}
          value={`− ${money(received)}`}
          style={{ color: "var(--ink-muted)" }}
        />
      ) : null}
      {job.total > 0 && job.due_amount > 0 ? (
        <BillRow
          kind="balance"
          label={t("gap.pm.balance")}
          value={money(job.due_amount)}
          style={{ ...BIG, color: "#b45309" }}
        />
      ) : null}
      {job.cost > 0 ? (
        <>
          {(breakdown.show ? [] : costItems).map((item) => (
            <BillRow
              key={`cost-${item.id}`}
              kind="cost-item"
              label={`${t("job.cost.title")}: ${item.description}`}
              value={money(item.amount)}
              style={{ color: "var(--ink-muted)" }}
            />
          ))}
          <BillRow
            kind="cost"
            label={t("job.cost.total")}
            value={money(job.cost)}
            style={{ color: "var(--ink-muted)" }}
          />
          {job.profit != null ? (
            <BillRow
              kind="profit"
              label={t(profitKey(job.profit, "job.profit", "job.loss"))}
              value={profitMoney(job.profit)}
              style={isLoss(job.profit) ? { ...BIG, color: LOSS_COLOR } : BIG}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** Send bill, and Remind while money is due. `onOpen("bill" | "remind")` opens the sheet. */
export function BillActions({ job, onOpen }) {
  const t = useT();
  if (!(job.total > 0)) return null;
  return (
    <div style={{ display: "flex", gap: "10px" }}>
      <MButton variant="secondary" flex icon="send" onClick={() => onOpen("bill")}>
        {t("gap.pm.sendBill")}
      </MButton>
      {job.due_amount > 0 ? (
        <MButton variant="secondary" flex icon="clock" onClick={() => onOpen("remind")}>
          {t("gap.pm.remind")}
        </MButton>
      ) : null}
    </div>
  );
}

/** The manager's OK on a completed job; the reply sheet that follows has Undo. */
export function ConfirmButton({ job }) {
  const t = useT();
  const { present } = useVoice();
  const confirm = useConfirmJob();
  if (job.confirm?.state !== "awaiting") return null;
  return (
    <MButton
      variant="primary"
      icon="shield-check"
      busy={confirm.isPending}
      onClick={() => confirm.mutate(job.id, { onSuccess: (response) => present(response) })}
    >
      {t("gap.pm.confirm")}
    </MButton>
  );
}

const LOG = { border: "1px solid var(--line)", borderRadius: "12px", padding: "6px 16px 4px" };
const LOG_ROW = {
  display: "flex",
  gap: "10px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
};
const LOG_TIME = { flex: "none", width: "58px", fontSize: "15px", color: "var(--ink-muted)" };
const LOG_BODY = { flex: "1", display: "flex", flexDirection: "column", gap: "2px" };

/** A logged value as a person reads it: money, the status and payment words, else as stored. */
export function logValue(t, field, value) {
  if (value === null || value === undefined || value === "") return null;
  if (field === "amount") {
    const n = Number(value);
    return Number.isFinite(n) ? money(n) : String(value);
  }
  if (field === "status") {
    const key = `status.${value}`;
    return t(key) === key ? String(value) : t(key);
  }
  if (field === "payment") {
    const key = `pay.${value}`;
    return t(key) === key ? String(value) : t(key);
  }
  return String(value);
}

/** The Changes card: who changed what, before to after, and the sentence it was said in. */
export function ChangesCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const log = detail.log ?? [];
  if (log.length === 0) return null;
  const said = new Map();
  for (const item of detail.timeline ?? []) {
    if (item.text) said.set(item.id, item.text);
  }
  return (
    <div style={LOG} data-part="changes">
      <div style={{ padding: "6px 0", fontSize: "17px", fontWeight: "600" }}>
        {t("gap.pm.changes")}
      </div>
      {log.map((row) => {
        const labelKey = `reply.fact.${row.field}`;
        const label = t(labelKey) === labelKey ? row.field : t(labelKey);
        const before = logValue(t, row.field, row.before);
        const after = logValue(t, row.field, row.after);
        const change =
          before === null ? `${label} ${after ?? ""}` : `${label} ${before} → ${after ?? ""}`;
        const sentence = row.update_id != null ? said.get(row.update_id) : null;
        const time = dayDiff(row.at) === 0 ? clock24(row.at) : monthDay(lang, row.at);
        return (
          <div key={row.id} style={LOG_ROW} data-change={row.field}>
            <span style={LOG_TIME}>{time}</span>
            <div style={LOG_BODY}>
              <span style={{ fontSize: "16px" }}>
                <b style={{ fontWeight: "600" }}>{pickField(lang, row, "by")}</b>
                {` · ${change.trim()}`}
              </span>
              {sentence ? (
                <span style={{ fontSize: "15px", color: "var(--ink-muted)" }}>
                  {`“${pickLine(lang, sentence)}”`}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const REMOVE = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "48px",
  padding: "0 4px",
  border: "0",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--danger-text)",
  cursor: "pointer",
};

/**
 * Remove job (manager and solo; not a confirmed job). The API has no call for it: the server
 * takes the sentence said on the job's page. The reply has Undo ("The job is back."); a refusal
 * is shown by the reply sheet as any other. `onRemoved` runs when the job is gone.
 */
export function RemoveButton({ job, onRemoved }) {
  const t = useT();
  const { present } = useVoice();
  const remove = useMutation({
    mutationFn: () =>
      api.say({ screen: "job", source: "typed", text: "yeh job hata do", job_id: job.id }),
    onSuccess: (response) => {
      present(response);
      if (response?.intent === "remove_job" && response.receipt?.status === "done") onRemoved?.();
    },
  });
  if (job.confirm?.state === "confirmed" || job.confirmed) return null;
  return (
    <>
      <button
        type="button"
        className="kk-btn-reset"
        style={REMOVE}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        <Icon name="x" size={18} stroke="var(--danger-text)" strokeWidth={2} />
        {remove.isPending ? t("gap.pm.removing") : t("gap.pm.removeJob")}
      </button>
      {remove.isError ? (
        <MErrorLine icon={remove.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
          {remove.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
        </MErrorLine>
      ) : null}
    </>
  );
}

/** "Today, Sat Nov 28": the due day with its weekday and date. */
export function dueValue(lang, due) {
  const near = dayDiff(due) >= -1 && dayDiff(due) <= 1;
  const date = weekdayDate(lang, due).replace(",", "");
  return near ? `${dueLabel(lang, due)}, ${date}` : date;
}

/** "today 14:40" / "Nov 25 14:40": when the job was completed (a day word in lower case). */
export function completedWhen(lang, at) {
  const diff = dayDiff(at);
  const label = dayLabel(lang, at);
  return `${diff === 0 || diff === -1 ? label.toLowerCase() : label} ${clock24(at)}`;
}
