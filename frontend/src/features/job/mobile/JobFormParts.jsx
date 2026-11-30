// The job page as a form on the phone (en-gap-job-form): the people/due/complaint rows, the Bill
// card, Send bill / Remind, Confirm, the Changes log and Remove. Lifted from the artboard; the
// numbers are the API's (see `job`, `items`, `log` of api.job). A thing the API does not send is
// not drawn: no discount without items, no advance date.

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api";
import { HelpBulb, Tip } from "@/components/ts/HelpTip.jsx";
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
import { changeLabel, changeRows, changeValue } from "../changeLog.js";

// Rows inside an open JobRow: no card of their own (owner, 30 Nov: smaller and more compact).
const CARD = { display: "flex", flexDirection: "column" };
const FIELD_ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "6px 0",
  fontSize: "15px",
};
const FIELD_LABEL = { flex: "none", width: "84px", color: "var(--ink-muted)" };
const FIELD_VALUE = { flex: "1", minWidth: "0", fontWeight: "500" };
const NO_MARGIN = { margin: "0" };

/** `{ key, label, value, onEdit?, editLabel?, node? }[]` (a `node` is the whole value cell, pencil and all) as label / value rows. */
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

// The bill as a payment summary: the tasks, a dashed rule, the total, the profit, then what was paid.
// Every amount on it ends on the same right edge, and every row is 32px high (20px line, 6px above and below).
const BILL = { display: "flex", flexDirection: "column", fontSize: "15px", lineHeight: "20px" };
const BILL_ROW = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: "12px",
  padding: "6px 0",
};
const AMOUNT = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const BIG = { fontWeight: "600", fontSize: "16px" };

function BillRow({ label, value, kind, style }) {
  return (
    <div data-row={kind} style={{ ...BILL_ROW, ...style }}>
      <span>{label}</span>
      {value === undefined ? null : <span style={AMOUNT}>{value}</span>}
    </div>
  );
}

// One grid for the whole table: the two amount columns line up down every row and widen with a long amount.
const TABLE = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto" };
// A row is only a wrapper (its cells sit on the table's grid), so it can carry the row's name.
const CELLS = { display: "contents" };
const TASK = { padding: "6px 0", minWidth: "0", overflowWrap: "anywhere" };
const NUM = { ...AMOUNT, padding: "6px 0 6px 16px", textAlign: "right" };
const BD_HEAD = { fontSize: "13px", color: "var(--ink-muted)", paddingTop: "0" };
const BD_TOTAL = { fontWeight: "600" };
// One rule across the three columns: a border on each cell would restart its dashes at every column.
const BD_RULE = { gridColumn: "1 / -1", borderTop: "1px dashed var(--line-strong)" };
// The tint reaches 8px past the text on both sides, so "Profit" and its amount stay on the table's edges.
const PROFIT = {
  ...BILL_ROW,
  margin: "6px -8px",
  padding: "6px 8px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  fontWeight: "600",
};
const PROFIT_NOTE = {
  display: "block",
  fontSize: "13px",
  lineHeight: "18px",
  fontWeight: "400",
  color: "var(--ink-muted)",
};
const dash = (value) => (value === null ? "–" : money(value));

/** The table that is always drawn: Task | Charged | Cost, the tasks, then a Total row. `model` is billTable's. */
function BreakdownRows({ model }) {
  const t = useT();
  const line = (kind, task, charged, cost, style) => (
    <div data-row={kind} style={CELLS}>
      <span style={{ ...TASK, ...style }}>{task}</span>
      <span style={{ ...NUM, ...style }}>{charged}</span>
      <span style={{ ...NUM, color: "var(--ink-muted)", ...style }}>{cost}</span>
    </div>
  );
  return (
    <div data-part="breakdown" style={TABLE}>
      {line("bd-head", t("bd.task"), t("bd.charged"), t("bd.cost"), BD_HEAD)}
      {model.rows.map((row, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are static text, task names may repeat
        <div key={index} style={CELLS}>
          {line("bd-task", row.task, dash(row.charged), dash(row.cost))}
        </div>
      ))}
      <div aria-hidden="true" style={BD_RULE} />
      {line("bd-total", t("bd.total"), dash(model.charged), dash(model.cost), BD_TOTAL)}
    </div>
  );
}

/** "Profit ₹400" (green) or "Loss ₹500" (red) on one line under the Total, with a quiet note when no cost was said. */
function ProfitLine({ model }) {
  const t = useT();
  if (model.profit === null) return null;
  const color = isLoss(model.profit) ? LOSS_COLOR : "#15803d";
  return (
    <div data-row="profit" style={{ ...PROFIT, color }}>
      <span style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
        <span>
          {t(profitKey(model.profit, "job.profit", "job.loss"))}
          {model.cost === null ? <span style={PROFIT_NOTE}>{t("bm.noCost")}</span> : null}
        </span>
        <HelpBulb
          text={t(model.cost === null ? "help.profit.nocost" : "help.profit")}
          style={{ marginTop: "2px" }}
        />
      </span>
      <span style={AMOUNT}>{profitMoney(model.profit)}</span>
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
  const { job } = detail;
  const model = billTable(detail, pickLine(lang, job.work));
  const estimateOnly = job.amount_kind === "estimate" && job.estimate;
  const received = Math.max(0, (job.paid ?? 0) - (job.advance ?? 0));
  return (
    <div style={BILL} data-part="bill">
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

const ICON = { margin: "0", flex: "none" };

/** Send bill, and Remind while money is due, as icons for the page head. `onOpen("bill" | "remind")` opens the sheet. */
export function BillActions({ job, onOpen }) {
  const t = useT();
  if (!(job.total > 0)) return null;
  return (
    <>
      <Tip action text={t("help.send")}>
        <MIconButton
          icon="send"
          label={t("gap.pm.sendBill")}
          style={ICON}
          onClick={() => onOpen("bill")}
        />
      </Tip>
      {job.due_amount > 0 ? (
        <Tip action text={t("help.remind")}>
          <MIconButton
            icon="clock"
            label={t("gap.pm.remind")}
            style={ICON}
            onClick={() => onOpen("remind")}
          />
        </Tip>
      ) : null}
    </>
  );
}

/** The manager's OK on a completed job; the reply sheet that follows has Undo. */
export function ConfirmButton({ job }) {
  const t = useT();
  const { present } = useVoice();
  const confirm = useConfirmJob();
  if (job.confirm?.state !== "awaiting") return null;
  const offline = confirm.error?.code === "network";
  return (
    <>
      <MButton
        variant="primary"
        icon="shield-check"
        busy={confirm.isPending}
        onClick={() => confirm.mutate(job.id, { onSuccess: (response) => present(response) })}
      >
        {t("gap.pm.confirm")}
      </MButton>
      {confirm.isError ? (
        <MErrorLine icon={offline ? "wifi-off" : "triangle-alert"}>
          {offline ? t("reply.network") : t("err.tryAgain")}
        </MErrorLine>
      ) : null}
    </>
  );
}

const LOG = { display: "flex", flexDirection: "column" };
const LOG_ROW = { display: "flex", gap: "10px", padding: "6px 0" };
const LOG_TIME = { flex: "none", width: "52px", fontSize: "13px", color: "var(--ink-muted)" };
const LOG_BODY = { flex: "1", display: "flex", flexDirection: "column", gap: "2px" };

/** The Changes list: who changed what, before to after, and the sentence it was said in. */
export function ChangesCard({ detail }) {
  const t = useT();
  const { lang } = useLang();
  const log = changeRows(detail.log);
  if (log.length === 0) return null;
  const said = new Map();
  for (const item of detail.timeline ?? []) {
    if (item.text) said.set(item.id, item.text);
  }
  return (
    <div style={LOG} data-part="changes">
      {log.map((row) => {
        const label = changeLabel(t, row);
        const before = changeValue(t, lang, row.field, row.before);
        const after = changeValue(t, lang, row.field, row.after);
        const change =
          before === null ? `${label} ${after ?? ""}` : `${label} ${before} → ${after ?? ""}`;
        const sentence = row.update_id != null ? said.get(row.update_id) : null;
        const time = dayDiff(row.at) === 0 ? clock24(row.at) : monthDay(lang, row.at);
        return (
          <div key={row.id} style={LOG_ROW} data-change={row.field}>
            <span style={LOG_TIME}>{time}</span>
            <div style={LOG_BODY}>
              <span style={{ fontSize: "14px" }}>
                <b style={{ fontWeight: "600" }}>{pickField(lang, row, "by")}</b>
                {` · ${change.trim()}`}
              </span>
              {sentence ? (
                <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>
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
  height: "40px",
  padding: "0",
  border: "0",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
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
          <Icon name="x" size={16} stroke="var(--danger-text)" strokeWidth={2} />
          {t("bm.delete")}
        </button>
        {failed}
      </>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <span style={{ fontSize: "15px", fontWeight: "500" }}>{t("bm.delete.ask")}</span>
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
