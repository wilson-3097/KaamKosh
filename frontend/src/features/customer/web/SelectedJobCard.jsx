// The "Selected job" card (en-web-imran-customer): the date and status badges, the words as said,
// and five field cards with pencils. The Amount pencil edits in place; the others focus the voice
// panel's text box, where the change is said or typed as a sentence (ARCHITECTURE 10.16).
import { useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WIconButton } from "@/components/ts/w/WIconButton.jsx";
import { isPartsCost } from "@/features/job/meta.js";
import BreakdownTable from "@/features/job/web/BreakdownTable.jsx";
import { PayBadge } from "@/features/jobs/web/soloTable.jsx";
import { focusComposer } from "@/features/voice/web/composerFocus.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { breakdownModel } from "@/lib/breakdown.js";
import { dateTime, money } from "@/lib/format.js";
import { AmountEditor } from "./FieldEditor.jsx";

const BADGES = { display: "flex", gap: "6px" };
const AS_SAID = {
  padding: "14px 16px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const AS_SAID_LABEL = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const AS_SAID_TEXT = { fontSize: "15px", lineHeight: "1.55" };
const GRID = { display: "flex", flexWrap: "wrap", gap: "10px" };
const FIELD = {
  flex: "1 1 200px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "12px 14px",
  border: "1px solid var(--line)",
  borderRadius: "8px",
};
const FIELD_LABEL = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const FIELD_VALUE = { fontSize: "15px", fontWeight: "500" };
const NOT_SAID = { color: "var(--ink-muted)", fontWeight: "400" };

// The status of a job as a badge: solo jobs are saved finished, the others are for safety.
const STATUS = {
  new: ["info", "plus"],
  in_progress: ["primary", "wrench"],
  waiting_parts: ["warning", "package"],
  completed: ["success", "check"],
};

/** One field card: the label, the pencil, then the value (or `editor` while it is edited). */
function FieldCard({ label, onEdit, editor, buttonRef, children }) {
  const t = useT();
  return (
    <div style={FIELD}>
      <span style={FIELD_LABEL}>
        {label}
        <WIconButton
          ref={buttonRef}
          label={t("w.customer.edit", { field: label })}
          onClick={onEdit}
        />
      </span>
      {editor ?? <span style={FIELD_VALUE}>{children}</span>}
    </div>
  );
}

/** What the card shows, read from the job in full: the live updates, newest first. */
function factsOf(detail, lang) {
  const live = [...(detail.timeline ?? [])]
    .filter((item) => !item.deleted_at)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id);
  // The plain field (as said) stands in when a pair is null.
  const said = (item, key) => {
    const pair = item[`${key}_t`];
    return pair ? pickLine(lang, pair) : (item[key] ?? "");
  };
  const updates = live.filter((item) => item.kind !== "cost_request" && !isPartsCost(item));
  const first = (key) => {
    for (const item of updates) {
      const text = said(item, key);
      if (text) return text;
    }
    return "";
  };
  const cost = live.find((item) => isPartsCost(item) && item.amount !== null);
  return {
    transcript: first("transcript"),
    diagnosis: first("diagnosis"),
    workDone: first("work_done"),
    partsCost: cost ? cost.amount : null,
  };
}

/**
 * SelectedJobCard({ detail, saved })
 * detail: the job in full (`JobDetail`). saved: the job is the one the open reply is about.
 */
export default function SelectedJobCard({ detail, saved = false, onAsk, hideBreakdown = false }) {
  const t = useT();
  const { lang } = useLang();
  const [editing, setEditing] = useState(false);
  const amountButton = useRef(null);
  const { job } = detail;
  const facts = factsOf(detail, lang);
  const [tone, icon] = STATUS[job.status] ?? STATUS.completed;
  const notSaid = <span style={NOT_SAID}>{t("w.customer.notSaid")}</span>;
  const ask = () => {
    if (onAsk) onAsk();
    else focusComposer();
  };
  const finding = t("reply.fact.finding");
  const workDone = t("w.customer.workDone");
  const amount = t("reply.fact.amount");
  const payment = t("reply.fact.payment");
  const parts = t("w.customer.partsCost");
  const breakdown = breakdownModel(detail);

  return (
    <WCard pad="20px" gap="14px" data-selected-job={job.id}>
      <WCardHead
        title={dateTime(lang, job.at)}
        subtitle={t("w.customer.selected")}
        action={
          <div style={BADGES}>
            <WBadge tone={tone} icon={icon}>
              {t(`status.${job.status}`)}
            </WBadge>
            {saved ? (
              <WBadge tone="primary" icon="check">
                {t("w.solo.justSaved")}
              </WBadge>
            ) : null}
          </div>
        }
      />
      {facts.transcript ? (
        <div style={AS_SAID}>
          <span style={AS_SAID_LABEL}>
            <Icon name="mic" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
            {t("w.customer.asSaid")}
          </span>
          <span style={AS_SAID_TEXT}>{`“${facts.transcript}”`}</span>
        </div>
      ) : null}
      <div style={GRID}>
        <FieldCard label={finding} onEdit={ask}>
          {facts.diagnosis || notSaid}
        </FieldCard>
        <FieldCard label={workDone} onEdit={ask}>
          {facts.workDone || notSaid}
        </FieldCard>
        <FieldCard
          label={amount}
          onEdit={() => setEditing(true)}
          buttonRef={amountButton}
          editor={
            editing ? (
              <AmountEditor
                job={job}
                label={amount}
                onClose={() => {
                  setEditing(false);
                  requestAnimationFrame(() => amountButton.current?.focus());
                }}
              />
            ) : undefined
          }
        >
          {money(job.total)}
        </FieldCard>
        <FieldCard label={payment} onEdit={ask}>
          {job.payment || job.total > 0 ? <PayBadge payment={job.payment ?? "pending"} /> : notSaid}
        </FieldCard>
        {breakdown.show ? null : (
          <FieldCard label={parts} onEdit={ask}>
            {(facts.partsCost ?? (job.cost > 0 ? job.cost : null)) === null
              ? notSaid
              : money(facts.partsCost ?? job.cost)}
          </FieldCard>
        )}
      </div>
      {breakdown.show && !hideBreakdown ? (
        <BreakdownTable model={breakdown} total={job.total > 0 ? job.total : null} />
      ) : null}
    </WCard>
  );
}
