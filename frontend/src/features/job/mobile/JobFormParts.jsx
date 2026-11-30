// The job page as a form on the phone (en-gap-job-form): the people/due/complaint rows, the Bill
// card, Send bill / Remind, Confirm, the Changes log and Remove. Lifted from the artboard; the
// numbers are the API's (see `job`, `items`, `log` of api.job). A thing the API does not send is
// not drawn: no discount without items, no advance date.

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { refresh, useConfirmJob } from "@/data/mutations.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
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
const FIELD_VALUE = { flex: "1", minWidth: "0", fontWeight: "500" };
const NO_MARGIN = { margin: "0" };

/** `{ key, label, value, onEdit?, editLabel?, node? }[]` (a `node` is the whole value cell, pencil and all) as the rows of the With / Due / Complaint card. */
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
          {row.node ? (
            <span style={FIELD_VALUE}>{row.node}</span>
          ) : (
            <>
              <span style={FIELD_VALUE}>{row.value}</span>
              {row.onEdit ? (
                <MIconButton label={row.editLabel} onClick={row.onEdit} style={NO_MARGIN} />
              ) : null}
            </>
          )}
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
  gridTemplateColumns: "1fr auto auto",
  gap: "12px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
  fontSize: "16px",
};
const PROFIT = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "4px 14px",
  padding: "12px 14px",
  margin: "6px 0",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
};
const MUTED = { fontSize: "14px", color: "var(--ink-muted)" };
const dash = (value) => (value === null ? "–" : money(value));

/** The table that is always drawn: Task | Charged | Cost, the tasks, then a Total row. `model` is billTable's. */
function BreakdownRows({ model }) {
  const t = useT();
  const line = (kind, task, charged, cost, style) => (
    <div data-row={kind} style={{ ...BD_ROW, ...style }}>
      <span>{task}</span>
      <span style={AMOUNT}>{charged}</span>
      <span style={AMOUNT}>{cost}</span>
    </div>
  );
  return (
    <div data-part="breakdown">
      {line("bd-head", t("bd.task"), t("bd.charged"), t("bd.cost"), {
        color: "var(--ink-muted)",
        fontSize: "14px",
        borderTop: "0",
      })}
      {model.rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are static text, task names may repeat
        <div key={index}>{line("bd-task", row.task, dash(row.charged), dash(row.cost))}</div>
      ))}
      {line("bd-total", t("bd.total"), dash(model.charged), dash(model.cost), {
        fontWeight: "600",
      })}
    </div>
  );
}

/** "Profit ₹400" (green) or "Loss ₹500" (red) with the Cost and Charged it comes from, and a quiet note when no cost was said. */
function ProfitLine({ model }) {
  const t = useT();
  if (model.profit === null) return null;
  const loss = isLoss(model.profit);
  return (
    <div data-row="profit" style={PROFIT}>
      <span
        style={{ fontSize: "18px", fontWeight: "700", color: loss ? LOSS_COLOR : "#15803d" }}
      >{`${t(profitKey(model.profit, "job.profit", "job.loss"))} ${profitMoney(model.profit)}`}</span>
      <span style={MUTED}>{`${t("bd.cost")} ${dash(model.cost)}`}</span>
      <span style={MUTED}>{`${t("bd.charged")} ${dash(model.charged)}`}</span>
      {model.cost === null ? <span style={MUTED}>{t("bm.noCost")}</span> : null}
    </div>
  );
}

/**
 * The money of the job, always drawn (never for a technician: the page does not mount it): the Task | Charged | Cost
 * table with its Total row, the Profit or Loss right after it, then the discount, advance, what else was received and
 * the balance due. Rows are the API's breakdown, else the items, else the work and the total (see billTable).
 */
export function BillCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const { job, items = [] } = detail;
  const model = billTable(detail, pickLine(lang, job.work));
  const estimateOnly = job.amount_kind === "estimate" && job.estimate;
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
      <BreakdownRows model={model} />
      <ProfitLine model={model} />
      {job.discount != null ? (
        <BillRow
          kind="discount"
          label={t("gap.pm.discount")}
          value={`− ${money(job.discount)}`}
          style={{ color: "var(--trend-up)" }}
        />
      ) : null}
      {estimateOnly ? (
        <BillRow
          kind="estimate"
          label={t("gap.pm.estimate", { amount: money(job.estimate.amount) })}
          style={{ color: "var(--ink-muted)" }}
        />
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
    </div>
  );
}

/** Send bill, and Remind while money is due. `onOpen("bill" | "remind")` opens the sheet. */
export function BillActions({ job, onOpen }) {
  const t = useT();
  if (!(job.total > 0)) return null;
  return (
    <div style={{ display: "flex", gap: "10px" }}>
      <MButton variant="secondary" size="48" flex icon="send" onClick={() => onOpen("bill")}>
        {t("gap.pm.sendBill")}
      </MButton>
      {job.due_amount > 0 ? (
        <MButton variant="secondary" size="48" flex icon="clock" onClick={() => onOpen("remind")}>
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
 * Delete job (manager and solo; not a confirmed job, and never drawn for a technician by the page): the first tap asks
 * "Delete this job?", the second deletes it (api.removeJob, soft). The reply sheet has Undo ("Say undo to bring it
 * back"); a refusal is shown by the reply sheet as any other. `onRemoved` runs when the job is gone.
 */
export function RemoveButton({ job, onRemoved }) {
  const t = useT();
  const client = useQueryClient();
  const { present } = useVoice();
  const [asking, setAsking] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.removeJob(job.id),
    onSuccess: (response) => {
      setAsking(false);
      present(response);
      if (
        !response?.refused &&
        (response?.receipt?.status === "done" || response?.card?.kind === "done")
      ) {
        refresh(client);
        onRemoved?.();
      }
    },
  });
  if (job.confirm?.state === "confirmed" || job.confirmed) return null;
  const failed = remove.isError ? (
    <MErrorLine icon={remove.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
      {remove.error?.code === "network" ? t("reply.network") : t("err.tryAgain")}
    </MErrorLine>
  ) : null;
  if (!asking) {
    return (
      <>
        <button
          type="button"
          className="kk-btn-reset"
          style={REMOVE}
          data-part="delete-job"
          onClick={() => {
            remove.reset();
            setAsking(true);
          }}
        >
          <Icon name="x" size={18} stroke="var(--danger-text)" strokeWidth={2} />
          {t("bm.delete")}
        </button>
        {failed}
      </>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <span style={{ fontSize: "16px", fontWeight: "500" }}>{t("bm.delete.ask")}</span>
      <div style={{ display: "flex", gap: "10px" }}>
        <MButton variant="secondary" size="48" flex onClick={() => setAsking(false)}>
          {t("action.cancel")}
        </MButton>
        <MButton
          variant="primary"
          size="48"
          flex
          busy={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {remove.isPending ? t("bm.deleting") : t("bm.delete.yes")}
        </MButton>
      </div>
      {failed}
    </div>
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
