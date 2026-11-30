// The phone's customer page (en-gap-customer): Place and Phone with their pencils, the "changed by
// voice" note, the three stats, Coming up, the jobs, Merge and Remind, and the dock hint.

import { lazy, Suspense, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { MRowList, MVisitRow } from "@/components/ts/m/MRowList.jsx";
import { useCustomer } from "@/data/queries.js";
import { LoadFailed, LoadingBlocks } from "@/features/jobs/mobile/soloParts.jsx";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { groupMobile, money, monthDay } from "@/lib/format.js";
import { customerProfit, isLoss, LOSS_COLOR, profitKey, profitMoney } from "@/lib/profit.js";
import {
  changedNote,
  comingUp,
  comingUpDay,
  lastContactChange,
  owedOf,
  remindJob,
} from "../view.js";
import ContactEditSheet from "./ContactEditSheet.jsx";
import MergeSheet from "./MergeSheet.jsx";

const BillSheet = lazy(() => import("@/features/bill/mobile/BillSheet.jsx"));

const BODY = { padding: "16px", gap: "14px" };
// The name with Merge and Remind as icons on its right.
const TITLE_ROW = { display: "flex", alignItems: "center", gap: "4px" };
const ICON = { width: "44px", height: "44px", margin: "0", flex: "none" };
const TITLE = {
  flex: "1",
  minWidth: "0",
  margin: "0",
  fontSize: "24px",
  lineHeight: "1.3",
  fontWeight: "600",
  color: "var(--ink)",
};
const BOX = { border: "1px solid var(--line)", borderRadius: "12px", padding: "0 16px" };
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 0",
  fontSize: "16px",
};
const ROW_NEXT = { ...ROW, borderTop: "1px solid var(--line)" };
const ROW_LABEL = { flex: "none", width: "92px", color: "var(--ink-muted)" };
const ROW_VALUE = { flex: "1", fontWeight: "500", minWidth: "0" };
const MUTED = { color: "var(--ink-muted)", fontWeight: "400" };
const PENCIL = {
  display: "inline-flex",
  width: "40px",
  height: "40px",
  alignItems: "center",
  justifyContent: "center",
  border: "0",
  borderRadius: "8px",
  background: "transparent",
  cursor: "pointer",
};
const NOTE = {
  display: "inline-flex",
  alignItems: "flex-start",
  gap: "6px",
  fontSize: "15px",
  lineHeight: "1.4",
  color: "var(--ink-muted)",
};
const STATS = { display: "grid", border: "1px solid var(--line)", borderRadius: "12px" };
const STAT = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  padding: "12px",
  minWidth: "0",
};
const DASH = "1px dashed var(--line)";
const STAT_LABEL = { fontSize: "14px", color: "var(--ink-muted)" };
const STAT_VALUE = { fontSize: "20px", fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const LAKH = 100000;
const HEADING = { fontSize: "17px", fontWeight: "600" };
const SOON = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "12px 14px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  textDecoration: "none",
  color: "inherit",
};
const SOON_DAY = { flex: "1", fontSize: "17px", fontWeight: "600" };
const SOON_WORK = { fontSize: "15px", color: "var(--ink-muted)" };
const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };
const VISIT_CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 10px",
  boxSizing: "border-box",
  borderRadius: "6px",
  border: "1px solid var(--info-line)",
  background: "var(--info-soft)",
  color: "var(--info-text)",
  fontSize: "16px",
  fontWeight: "500",
  whiteSpace: "nowrap",
};
const LINK = { display: "block", color: "inherit", textDecoration: "none" };

function positive(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** One Place or Phone row. `value` null draws "Not saved". */
function ContactRow({ label, value, next, onEdit }) {
  const t = useT();
  return (
    <div style={next ? ROW_NEXT : ROW}>
      <span style={ROW_LABEL}>{label}</span>
      <span style={ROW_VALUE}>
        {value ? value : <span style={MUTED}>{t("gap.customer.notSaved")}</span>}
      </span>
      <button
        type="button"
        className="kk-btn-reset"
        aria-label={t("gap.customer.change", { field: label })}
        onClick={onEdit}
        style={PENCIL}
      >
        <Icon name="pencil" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
      </button>
    </div>
  );
}

/**
 * The customer's figures: three across, or two by two when there are four or an amount runs to lakhs, so a long
 * amount never meets its neighbour. An odd last cell takes the whole row.
 */
export function Stats({ cells }) {
  const wide = cells.some((cell) => Math.abs(cell.big ?? 0) >= LAKH);
  const cols = cells.length > 3 || wide ? 2 : 3;
  return (
    <div style={{ ...STATS, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {cells.map((cell, i) => (
        <div
          key={cell.id}
          style={{
            ...STAT,
            ...(i % cols ? { borderLeft: DASH } : null),
            ...(i >= cols ? { borderTop: DASH } : null),
            ...(cols === 2 && i === cells.length - 1 && cells.length % 2 === 1
              ? { gridColumn: "1 / -1", borderLeft: "0" }
              : null),
          }}
        >
          <span style={STAT_LABEL}>{cell.label}</span>
          <span style={cell.color ? { ...STAT_VALUE, color: cell.color } : STAT_VALUE}>
            {cell.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** The customer page on the phone. Props: none (the address says which customer). */
export default function MobileCustomer() {
  const t = useT();
  const { lang } = useLang();
  const { id } = useParams();
  const customerId = positive(id);
  const page = useCustomer(customerId);
  const [sheet, setSheet] = useState(null);

  const code = page.error?.code;
  if (code === "not_found" || code === "bad_request" || code === "not_allowed") {
    return <Navigate to="/jobs" replace />;
  }
  if (page.isError && !page.data) {
    return (
      <MobileShell body={BODY}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        <LoadFailed error={page.error} onRetry={() => page.refetch()} />
      </MobileShell>
    );
  }
  if (!page.data) {
    return (
      <MobileShell body={BODY}>
        <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
        <LoadingBlocks />
      </MobileShell>
    );
  }

  const { customer, stats, jobs, latest } = page.data;
  const kept = customerProfit(jobs);
  const name = pickField(lang, customer, "name");
  const place = pickField(lang, customer, "place");
  const phone = customer.phone ? groupMobile(customer.phone) : "";
  const newest = jobs[0] ?? null;
  const change = lastContactChange(customer, latest?.log);
  const note = change ? changedNote(lang, change) : null;
  const soon = comingUp(jobs);
  const remind = remindJob(jobs);

  return (
    <MobileShell
      body={BODY}
      footer={
        <VoiceDock
          screen={newest ? "job" : "jobs"}
          jobId={newest?.id ?? null}
          hint={t("gap.customer.hint", { name })}
        />
      }
      overlay={
        <>
          {sheet?.kind === "edit" && newest ? (
            <ContactEditSheet
              jobId={newest.id}
              field={sheet.field}
              current={sheet.field === "phone" ? (customer.phone ?? "") : (customer.place ?? "")}
              onClose={() => setSheet(null)}
            />
          ) : null}
          {sheet?.kind === "merge" ? (
            <MergeSheet customer={{ id: customer.id, name }} onClose={() => setSheet(null)} />
          ) : null}
          {sheet?.kind === "remind" && remind ? (
            <Suspense fallback={null}>
              <BillSheet open onClose={() => setSheet(null)} jobId={remind.id} kind="remind" />
            </Suspense>
          ) : null}
        </>
      }
    >
      <MBackLink to="/jobs">{t("nav.jobs")}</MBackLink>
      <div style={TITLE_ROW}>
        <h1 style={TITLE}>{name}</h1>
        <MIconButton
          icon="users"
          label={t("gap.customer.merge")}
          title={t("gap.customer.merge")}
          onClick={() => setSheet({ kind: "merge" })}
          style={ICON}
        />
        <MIconButton
          icon="clock"
          label={t("gap.customer.remind")}
          title={t("gap.customer.remind")}
          disabled={!remind}
          onClick={() => setSheet({ kind: "remind" })}
          style={remind ? ICON : { ...ICON, opacity: 0.4, cursor: "not-allowed" }}
        />
      </div>
      <div style={BOX}>
        <ContactRow
          label={t("gap.customer.place")}
          value={place}
          onEdit={() => newest && setSheet({ kind: "edit", field: "place" })}
        />
        <ContactRow
          next
          label={t("gap.customer.phone")}
          value={phone}
          onEdit={() => newest && setSheet({ kind: "edit", field: "phone" })}
        />
      </div>
      {note ? (
        <span style={NOTE}>
          <Icon name="pencil" size={16} stroke="var(--ink-muted)" strokeWidth={2} />
          <span>{t(note.key, note.vars)}</span>
        </span>
      ) : null}
      <Stats
        cells={[
          { id: "jobs", label: t("gap.customer.jobs"), value: stats.jobs },
          {
            id: "earned",
            label: t("gap.customer.earned"),
            value: money(stats.earned),
            big: stats.earned,
          },
          {
            id: "due",
            label: t("gap.customer.due"),
            value: money(owedOf(jobs)),
            big: owedOf(jobs),
          },
          kept === null
            ? null
            : {
                id: "kept",
                label: t(profitKey(kept, "job.profit", "job.loss")),
                value: profitMoney(kept),
                big: kept,
                color: isLoss(kept) ? LOSS_COLOR : null,
              },
        ].filter(Boolean)}
      />
      {soon.length > 0 ? (
        <>
          <div style={HEADING}>{t("gap.customer.comingUp")}</div>
          {soon.map((job) => (
            <Link key={job.id} to={`/jobs/${job.id}`} style={SOON}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                <span style={SOON_DAY}>{comingUpDay(lang, job)}</span>
              </div>
              <span style={SOON_WORK}>{pickLine(lang, job.work)}</span>
              {job.visit_time ? (
                <div style={CHIPS}>
                  <span style={VISIT_CHIP}>
                    <Icon name="clock" size={16} stroke="var(--info-text)" strokeWidth={2} />
                    {t("gap.customer.visit", { time: job.visit_time })}
                  </span>
                </div>
              ) : null}
            </Link>
          ))}
        </>
      ) : null}
      {jobs.length > 0 ? (
        <>
          <div style={HEADING}>{t("gap.customer.jobs")}</div>
          <MRowList pad="2">
            {jobs.map((job, index) => (
              <Link key={job.id} to={`/jobs/${job.id}`} style={LINK}>
                <MVisitRow
                  first={index === 0}
                  date={monthDay(lang, job.at)}
                  work={pickLine(lang, job.work)}
                  amount={money(job.total)}
                />
              </Link>
            ))}
          </MRowList>
        </>
      ) : null}
    </MobileShell>
  );
}
