// The phone's job page body in the redesign: the hero (still due, paid bar, actions), where the money goes, work and
// parts, then the fields that edit the job. The web page keeps JobMain; this reuses its pieces (edit hook, fields, patches).

import { type CSSProperties, type ReactNode, useContext, useMemo, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import {
  Chip,
  EmptyHint,
  HeroCard,
  PayBar,
  RupeeIcon,
  SectionHead,
  SpeakButton,
  StatusIcon,
} from "@/components/ts/m/redesign/index.ts";
import { EditField } from "@/features/job/details/EditField.tsx";
import { factsOf } from "@/features/job/details/jobFacts.ts";
import { jobMoney } from "@/features/job/details/jobMoney.ts";
import { partRows } from "@/features/job/details/MyCost.tsx";
import { PartModal, parseRupees } from "@/features/job/details/PartModal.tsx";
import { PaymentField } from "@/features/job/details/PaymentField.tsx";
import {
  applyAddPart,
  applyAmount,
  applyEditPart,
  applyRemovePart,
  applyText,
} from "@/features/job/details/patches.ts";
import { latestStep, railSteps } from "@/features/job/details/railSteps.ts";
import { TimelineCard } from "@/features/job/details/Timeline.tsx";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T, Viewer } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import { HeardLine, newestSpoken } from "@/features/job/parts/index.ts";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { money, shortDate } from "@/lib/format.js";
import { useTween } from "@/lib/motion.ts";
import { HoldDelete } from "./HoldDelete.tsx";
import { PayAsk } from "./PayAsk.tsx";
import { ProfitView } from "./ProfitView.tsx";
import { useGotPayment } from "./useGotPayment.ts";
import { type WorkLine, WorkRows } from "./WorkParts.tsx";
import "@/features/job/details/styles.js";
import "./phoneJobStyles.js";

const CARD: CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  overflow: "hidden",
};
const BTN: CSSProperties = {
  flex: 1,
  minHeight: 52,
  padding: "0 12px",
  borderRadius: 26,
  border: "1px solid var(--line-a-dark)",
  background: "var(--shell-overlay)",
  color: "inherit",
  font: "inherit",
  fontWeight: 700,
  cursor: "pointer",
};
const BTN_PRIMARY: CSSProperties = {
  ...BTN,
  background: "var(--primary-dark-text, #1dc98c)",
  borderColor: "transparent",
  color: "#04140d",
  fontWeight: 800,
  display: "flex",
  gap: 8,
  alignItems: "center",
  justifyContent: "center",
};
const SQUARE: CSSProperties = {
  ...BTN,
  flex: "none",
  width: 52,
  padding: 0,
  display: "grid",
  placeItems: "center",
};
const ADD_TILE: CSSProperties = {
  marginTop: 8,
  minHeight: 48,
  width: "100%",
  borderRadius: "var(--r-card)",
  background: "none",
  border: "1.5px dashed oklch(0.25 0.01 180 / 0.22)",
  color: "var(--neem-text, var(--neem))",
  font: "inherit",
  fontWeight: 700,
  fontSize: 14,
  display: "flex",
  gap: 8,
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};
const WIDE: CSSProperties = {
  minHeight: 48,
  width: "100%",
  borderRadius: 24,
  border: "1px solid var(--line-a)",
  background: "var(--card)",
  color: "inherit",
  font: "inherit",
  fontWeight: 700,
  fontSize: 14,
  display: "flex",
  gap: 8,
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};

export interface MobileJobMainProps {
  detail: Detail;
  viewer: Viewer;
  /** Above the hero: the three-dot menu. */
  head?: ReactNode;
  /** Under the fields: what only a team has, and the changes. */
  extras?: ReactNode;
  /** Share and Remind (the two round buttons of the hero); offered only when there is a bill. */
  onShare?: () => void;
  onRemind?: () => void;
  /** Bill PDF (shown under the tiles when there is a bill). */
  onPdf?: () => void;
  /** Send the bill PDF through the phone's share sheet (WhatsApp); absent where the browser cannot. */
  onSendPdf?: () => void;
  /** Delete job: a quiet danger row at the end of the page. */
  onDelete?: () => void;
  /** Right after Work and parts (the Changes). */
  changes?: ReactNode;
  now?: Date;
}

export default function MobileJobMain({
  detail,
  viewer,
  head,
  extras,
  changes,
  onShare,
  onRemind,
  onPdf,
  onSendPdf,
  onDelete,
  now,
}: MobileJobMainProps) {
  const t = useT() as T;
  const { lang } = useLang();
  const { job } = detail;
  const { run, toast } = useJobEdit(job.id);
  const voiceCtx = useContext(VoiceContext) as { startListening?: () => void } | null;
  const startListening = () => voiceCtx?.startListening?.();
  const [modal, setModal] = useState<{
    edit: { id: number; description: string; amount: number } | null;
  } | null>(null);
  const clock = useMemo(() => now ?? new Date(), [now]);
  const m = jobMoney(job);
  const leftShown = useTween(m.left);
  const paidShown = useTween(m.paid);
  const facts = factsOf(detail, lang);
  const steps = useMemo(() => railSteps(detail, { t, lang, viewer }), [detail, t, lang, viewer]);
  const who = pickField(lang, job, "customer") || t("reply.noCustomer");
  const work = pickLine(lang, job.work);
  const title = work || pickField(lang, job, "vehicle") || who;
  const subtitle = [who, shortDate(lang, job.created_at || job.at)].join(" · ");
  const said = [
    { label: t("r3.job.heard.customer"), value: who },
    { label: t("r3.job.heard.work"), value: work },
    { label: t("r3.job.heard.amount"), value: viewer.money && m.billed ? money(m.total) : "" },
  ].filter((f) => f.value);
  const lines = (billTable(detail, work).rows as { task: string; charged: number | null }[]).filter(
    (r) => r.charged !== null,
  );
  const parts = partRows(detail, t("r3.myCost.bought"));
  const cost = Number(job.cost) || parts.reduce((n, r) => n + r.amount, 0);
  const profit = m.billed ? m.total - cost : null;
  const loss = profit !== null && cost > 0 && profit < 0;

  const saveText =
    (field: "finding" | "work_done", key: "diagnosis" | "work_done", saved: string) =>
    (text: string) =>
      void run({
        patch: (d) => applyText(d, key, text),
        call: () => api.editJob(job.id, { field, value: text }),
        saved,
      });
  const saveAmount = (text: string) => {
    const n = parseRupees(text);
    if (n === null) return;
    void run({
      patch: (d) => applyAmount(d, n),
      call: () => api.editJob(job.id, { field: "amount", value: n }),
      saved: t("jd.saved.amount"),
    });
  };
  const { pay, setPay, gotPayment, savePay } = useGotPayment(job.id, m, run);
  const submitPart = (part: { description: string; amount: number }) => {
    const target = modal?.edit ?? null;
    if (target)
      void run({
        patch: (d) => applyEditPart(d, target.id, part.description, part.amount),
        call: () => api.editCost(job.id, target.id, part),
        saved: t("jd.saved.part"),
      });
    else
      void run({
        patch: (d) => applyAddPart(d, part.description, part.amount),
        call: () => api.addCost(job.id, part),
        saved: t("jd.saved.partAdded"),
      });
  };

  // ---- read-outs, from the same figures as the screen
  const base = { work: title, who };
  const heroRead = !m.billed
    ? t("rd.job.readNoBill", base)
    : m.left <= 0
      ? t("rd.job.readPaid", { ...base, bill: money(m.total) })
      : m.paid > 0
        ? t("rd.job.readDue", {
            ...base,
            due: money(m.left),
            paid: money(m.paid),
            bill: money(m.total),
          })
        : t("rd.job.readDueNone", { ...base, due: money(m.left), bill: money(m.total) });
  const splitRead = loss
    ? t("rd.job.readLoss", {
        amount: money(-(profit ?? 0)),
        parts: money(cost),
        bill: money(m.total),
      })
    : t("rd.job.readSplit", {
        bill: money(m.total),
        parts: money(cost),
        profit: money(profit ?? 0),
      });
  const partsRead = parts.length
    ? t("rd.job.readParts", { n: parts.length, parts: money(cost) })
    : t("rd.job.readNoParts");
  const listen = (title_: string) => t("rd.job.listen", { title: title_ });

  // ---- hero
  const owing = viewer.money && m.billed && m.left > 0;
  const kind = !viewer.money
    ? job.status === "completed"
      ? "paid"
      : "open"
    : !m.billed
      ? "nobill"
      : m.left <= 0
        ? "paid"
        : m.paid > 0
          ? "owed"
          : "open";
  const icon = (label: string) =>
    label === "coin" ? (
      <RupeeIcon size={20} strokeWidth={2.25} />
    ) : (
      <Icon name={label} size={20} strokeWidth={2.25} style={undefined} />
    );
  const actions =
    viewer.money && !m.billed ? (
      <button type="button" style={BTN_PRIMARY} onClick={() => startListening()}>
        {icon("mic")}
        {t("rd.job.sayBillTitle")}
      </button>
    ) : viewer.money ? (
      <>
        {owing ? (
          <>
            <button type="button" style={BTN_PRIMARY} onClick={gotPayment}>
              {icon("coin")}
              {t("rd.job.gotPayment")}
            </button>
            {onRemind ? (
              <button type="button" style={SQUARE} aria-label={t("rd.b.remind")} onClick={onRemind}>
                {icon("bell")}
              </button>
            ) : null}
            {onShare ? (
              <button type="button" style={SQUARE} aria-label={t("jd.share")} onClick={onShare}>
                {icon("share")}
              </button>
            ) : null}
          </>
        ) : onShare ? (
          <button type="button" style={BTN_PRIMARY} onClick={onShare}>
            {icon("share")}
            {t("jd.share")}
          </button>
        ) : null}
      </>
    ) : undefined;
  const heroMoney = viewer.money;
  const big = !heroMoney
    ? undefined
    : !m.billed
      ? t("rd.job.noBill")
      : m.left > 0
        ? money(leftShown)
        : t("rd.job.paidFull");
  const bigLabel = !heroMoney
    ? undefined
    : !m.billed
      ? t("rd.m.nothing")
      : m.left > 0
        ? t("rd.job.still")
        : t("rd.job.paidFullLabel");

  const hero = (
    <HeroCard
      title={title}
      subtitle={subtitle}
      leading={<StatusIcon kind={kind} size={48} label={title} />}
      trailing={<SpeakButton text={heroRead} label={listen(title)} dark size={48} quiet />}
      big={big}
      bigLabel={bigLabel}
      muted={heroMoney && !m.billed}
      actions={actions}
    >
      {heroMoney && m.billed ? (
        <PayBar
          paid={m.paid}
          bill={m.total}
          labels={{
            paid: `${t("rd.b.tilePaid")} ${money(paidShown)}`,
            bill: `${t("rd.b.tileBill")} ${money(m.total)}`,
          }}
        />
      ) : null}
    </HeroCard>
  );

  const tile = (label: string, value: string, color?: string) => (
    <div
      style={{
        background: "var(--card)",
        border: "1px solid var(--line-a)",
        borderRadius: "var(--r-card-inner)",
        padding: "10px 12px",
        minWidth: 0,
      }}
    >
      <small style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{label}</small>
      <b
        style={{
          fontSize: 17,
          letterSpacing: "-0.02em",
          fontVariantNumeric: "tabular-nums",
          color,
        }}
      >
        {value}
      </b>
    </div>
  );
  const tiles = viewer.money ? (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 8,
        marginTop: 12,
      }}
    >
      {tile(t("rd.b.tileBill"), m.billed ? money(m.total) : "—")}
      {tile(t("rd.b.tilePaid"), money(m.paid), "var(--ok)")}
      {tile(t("rd.b.tileDue"), money(m.left), m.left > 0 ? "var(--warn)" : "var(--muted)")}
    </div>
  ) : null;

  // ---- where the money goes
  const splitTitle = t("rd.job.splitTitle");
  const split = viewer.money ? (
    <section aria-label={splitTitle} data-part="split">
      <SectionHead
        title={splitTitle}
        speakText={m.billed && cost > 0 ? splitRead : t("rd.job.splitEmpty")}
        speakLabel={listen(splitTitle)}
        quiet
      />
      {m.billed && cost > 0 ? (
        <div style={{ ...CARD, padding: "var(--pad-card)" }}>
          <ProfitView bill={m.total} cost={cost} />
        </div>
      ) : (
        <EmptyHint
          icon={<Icon name="coin" size={20} style={undefined} />}
          title={t("rd.job.splitEmpty")}
          sayPhrase={t("rd.job.sayBillParts")}
        />
      )}
    </section>
  ) : null;

  // ---- work and parts
  const workTitle = t("rd.job.workTitle");
  const labour: WorkLine[] = m.billed
    ? lines.map((r, i) => ({ key: `l${i}`, title: r.task, amount: r.charged ?? 0 }))
    : [];
  const partLines: WorkLine[] = parts.map((r) => ({
    key: `p${r.id}`,
    title: r.description,
    sub: t("rd.m.parts"),
    amount: r.amount,
    onOpen: r.id < 0 ? undefined : () => setModal({ edit: r }),
    onRemove:
      r.id < 0
        ? undefined
        : () =>
            void run({
              patch: (d) => applyRemovePart(d, r.id),
              call: () => api.removeCost(job.id, r.id),
              saved: t("jd.saved.partRemoved"),
            }),
    removeLabel: t("jd.part.removeAria", { name: r.description }),
  }));
  const partsView = viewer.money ? (
    <section aria-label={workTitle} data-part="parts">
      <SectionHead title={workTitle} speakText={partsRead} speakLabel={listen(workTitle)} quiet />
      <WorkRows t={t} labour={labour} parts={partLines} hints />
      <button type="button" style={ADD_TILE} onClick={() => setModal({ edit: null })}>
        <Icon name="plus" size={20} strokeWidth={2.25} style={undefined} />
        {t("r3.myCost.add")}
      </button>
      <PartModal
        open={modal !== null}
        edit={modal?.edit ?? null}
        onClose={() => setModal(null)}
        onSubmit={submitPart}
      />
    </section>
  ) : null;

  // ---- the old blocks, in the mockup's language: Timeline, what was heard, Details (the edit fields), Bill PDF, Delete
  const latest = latestStep(steps);
  const timelineTitle = t("jd.rail.card");
  const timelineRead = `${timelineTitle}. ${[latest.title, latest.sub].filter(Boolean).join(", ")}`;
  const timeline = (
    <section aria-label={timelineTitle} data-part="timeline-section">
      <SectionHead
        title={timelineTitle}
        speakText={timelineRead}
        speakLabel={listen(timelineTitle)}
        quiet
      />
      <TimelineCard steps={steps} now={clock} />
    </section>
  );
  const detailsTitle = t("rd.c.details");
  const amountText = viewer.money && m.billed ? money(m.total) : "";
  const detailsRead = [
    [t("jd.field.finding"), facts.finding],
    [t("jd.field.work"), facts.workDone],
    ...(viewer.money ? [[t("jd.field.amount"), amountText]] : []),
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(". ");
  const row = (icon_: ReactNode, field: ReactNode) => (
    <div className="kk-frow">
      <Chip tone="primary">{icon_}</Chip>
      {field}
    </div>
  );
  const ico = (name: string) => <Icon name={name} size={18} strokeWidth={2} style={undefined} />;
  const heard = newestSpoken(detail.timeline ?? [], detail.heard_id) ? (
    <div className="jd-heard" data-part="heard" style={{ marginBottom: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <HeardLine timeline={detail.timeline ?? []} heardId={detail.heard_id} fields={said} />
      </div>
    </div>
  ) : null;
  const detailsView = (
    <section aria-label={detailsTitle} data-part="details">
      <SectionHead
        title={detailsTitle}
        speakText={detailsRead || undefined}
        speakLabel={listen(detailsTitle)}
        quiet
      />
      {heard}
      <div className="kk-rows">
        {row(
          ico("search"),
          <EditField
            label={t("jd.field.finding")}
            display={facts.finding}
            initial={facts.finding}
            onSave={saveText("finding", "diagnosis", t("jd.saved.finding"))}
          />,
        )}
        {row(
          ico("wrench"),
          <EditField
            label={t("jd.field.work")}
            display={facts.workDone}
            initial={facts.workDone}
            onSave={saveText("work_done", "work_done", t("jd.saved.work"))}
          />,
        )}
        {viewer.money ? (
          <>
            {row(
              <RupeeIcon size={18} />,
              <EditField
                label={t("jd.field.amount")}
                display={amountText}
                initial={m.billed ? String(m.total) : ""}
                inputMode="numeric"
                validate={(x) => (parseRupees(x) === null ? t("jd.err.amount") : null)}
                onSave={saveAmount}
              />,
            )}
            {row(ico("wallet"), <PaymentField jobId={job.id} m={m} run={run} />)}
          </>
        ) : null}
      </div>
    </section>
  );
  const pdfButton =
    viewer.money && m.billed && onPdf ? (
      <button type="button" style={{ ...WIDE, marginTop: 10 }} onClick={onPdf}>
        <Icon name="file-text" size={20} strokeWidth={2} style={undefined} />
        {t("jd.billPdf")}
      </button>
    ) : null;
  const sendButton =
    viewer.money && m.billed && onSendPdf ? (
      <button type="button" style={{ ...WIDE, marginTop: 10 }} onClick={onSendPdf}>
        <Icon name="send" size={20} strokeWidth={2} style={undefined} />
        {t("jd.sendPdf")}
      </button>
    ) : null;
  const deleteRow = onDelete ? <HoldDelete onDone={onDelete} /> : null;

  return (
    <div
      className="jd-main m"
      data-variant="phone"
      data-selected-job={job.id}
      style={{ display: "flex", flexDirection: "column" }}
    >
      {head}
      <div style={{ marginTop: 6 }}>{hero}</div>
      {pay ? (
        <div style={{ marginTop: 10 }}>
          <PayAsk id="rd-pay-amount" pay={pay} setPay={setPay} onSave={savePay} due={m.left} />
        </div>
      ) : null}
      {tiles}
      {pdfButton}
      {sendButton}
      {split}
      {partsView}
      {changes}
      {timeline}
      {detailsView}
      {extras ? <div style={{ marginTop: 16, display: "grid", gap: 10 }}>{extras}</div> : null}
      {deleteRow}
      <ToastView toast={toast} />
    </div>
  );
}
