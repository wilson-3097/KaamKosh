// The "Selected job" card (en-web-imran-customer): the date and status badges, the words as said,
// and five field cards (Finding, Work done, Amount, Payment, Parts cost). Each pencil edits that field in place.
// The bill breakdown is the Bill card's, never drawn here.

import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { isPartsCost } from "@/features/job/meta.js";
import InlineField from "@/features/job/web/InlineField.jsx";
import { useJobWrite } from "@/features/job/web/useJobWrite.js";
import { PayBadge } from "@/features/jobs/web/soloTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { findingFromWork } from "@/lib/finding.js";
import { dateTime, money } from "@/lib/format.js";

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
const NOT_SAID = { color: "var(--ink-muted)", fontWeight: "400" };

// The status of a job as a badge: solo jobs are saved finished, the others are for safety.
const STATUS = {
  new: ["info", "plus"],
  in_progress: ["primary", "wrench"],
  waiting_parts: ["warning", "package"],
  completed: ["success", "check"],
};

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
export default function SelectedJobCard({ detail, saved = false }) {
  const t = useT();
  const { lang } = useLang();
  const write = useJobWrite();
  const { job } = detail;
  const facts = factsOf(detail, lang);
  const [tone, icon] = STATUS[job.status] ?? STATUS.completed;
  const notSaid = <span style={NOT_SAID}>{t("w.customer.notSaid")}</span>;
  const save = (field) => (value) => write(() => api.editJob(job.id, { field, value }));
  const parts = facts.partsCost ?? (job.cost > 0 ? job.cost : null);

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
        <InlineField
          field="finding"
          label={t("reply.fact.finding")}
          initial={facts.diagnosis || findingFromWork(facts.workDone)}
          onSave={save("finding")}
        >
          {facts.diagnosis || findingFromWork(facts.workDone) || notSaid}
        </InlineField>
        <InlineField
          field="work_done"
          label={t("w.customer.workDone")}
          initial={facts.workDone}
          onSave={save("work_done")}
        >
          {facts.workDone || notSaid}
        </InlineField>
        <InlineField
          field="amount"
          label={t("reply.fact.amount")}
          kind="money"
          initial={job.total > 0 ? job.total : ""}
          onSave={save("amount")}
        >
          {money(job.total)}
        </InlineField>
        <InlineField
          field="payment"
          label={t("reply.fact.payment")}
          kind="payment"
          options={[
            ["paid", t("pay.paid")],
            ["part", t("pay.partial")],
          ]}
          initial="paid"
          onSave={save("payment")}
        >
          {job.payment || job.total > 0 ? <PayBadge payment={job.payment ?? "pending"} /> : notSaid}
        </InlineField>
        <InlineField
          field="parts_cost"
          label={t("w.customer.partsCost")}
          kind="money"
          initial={parts ?? ""}
          onSave={save("parts_cost")}
        >
          {parts === null ? notSaid : money(parts)}
        </InlineField>
      </div>
    </WCard>
  );
}
