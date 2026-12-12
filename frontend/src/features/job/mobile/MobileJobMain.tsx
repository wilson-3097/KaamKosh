// The phone's job page body in the redesign: the hero (still due, paid bar, actions), where the money goes, work and
// parts, then the fields that edit the job. The web page keeps JobMain; this reuses its pieces (edit hook, fields, patches).
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import {
  EmptyHint,
  HeroCard,
  IconRow,
  PayBar,
  SectionHead,
  SpeakButton,
  SplitBar,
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
  applyReceived,
  applyRemovePart,
  applyText,
} from "@/features/job/details/patches.ts";
import { railSteps } from "@/features/job/details/railSteps.ts";
import { TimelineCard } from "@/features/job/details/Timeline.tsx";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T, Viewer } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import { HeardLine, newestSpoken } from "@/features/job/parts/index.ts";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { dateTime, money } from "@/lib/format.js";
import "@/features/job/details/styles.js";

const CARD: CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  overflow: "hidden",
};
const SECTION: CSSProperties = { display: "flex", flexDirection: "column", gap: 10 };
const BTN: CSSProperties = {
  flex: 1,
  minHeight: 48,
  padding: "0 12px",
  borderRadius: "var(--r-card-inner)",
  border: "1px solid var(--line-a-dark)",
  background: "var(--shell-overlay)",
  color: "inherit",
  font: "inherit",
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
};
const BTN_PRIMARY: CSSProperties = {
  ...BTN,
  background: "var(--primary-dark-text, #1dc98c)",
  borderColor: "transparent",
  color: "#04140d",
};
const CHIP: CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: "var(--r-card-inner)",
  display: "grid",
  placeItems: "center",
  background: "var(--paper)",
  color: "var(--muted)",
};
const GHOST: CSSProperties = {
  minHeight: 48,
  padding: "0 var(--pad-card)",
  border: 0,
  background: "transparent",
  color: "var(--primary)",
  font: "inherit",
  fontWeight: 600,
  fontSize: 14,
  textAlign: "left",
  cursor: "pointer",
};

const glyph = (name: string) => (
  <span style={CHIP}>
    <Icon name={name} size={18} strokeWidth={2} style={undefined} />
  </span>
);

export interface MobileJobMainProps {
  detail: Detail;
  viewer: Viewer;
  /** Above the hero: the three-dot menu. */
  head?: ReactNode;
  /** Under the fields: what only a team has, and the changes. */
  extras?: ReactNode;
  /** Share and Bill PDF; offered only when there is a bill. */
  onShare?: () => void;
  onPdf?: () => void;
  now?: Date;
}

export default function MobileJobMain({
  detail,
  viewer,
  head,
  extras,
  onShare,
  onPdf,
  now,
}: MobileJobMainProps) {
  const t = useT() as T;
  const { lang } = useLang();
  const { job } = detail;
  const { run, toast } = useJobEdit(job.id);
  const [modal, setModal] = useState<{
    edit: { id: number; description: string; amount: number } | null;
  } | null>(null);
  const [pay, setPay] = useState<{ text: string; bad: boolean } | null>(null);
  const clock = useMemo(() => now ?? new Date(), [now]);
  const m = jobMoney(job);
  const facts = factsOf(detail, lang);
  const steps = useMemo(() => railSteps(detail, { t, lang, viewer }), [detail, t, lang, viewer]);
  const who = pickField(lang, job, "customer") || t("reply.noCustomer");
  const work = pickLine(lang, job.work);
  const title = work || pickField(lang, job, "vehicle") || who;
  const subtitle = [
    who,
    t("voice.context.job", { n: job.number }),
    dateTime(lang, job.created_at || job.at),
  ].join(" · ");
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
  const receive = (received: number, saved: string) =>
    void run({
      patch: (d) => applyReceived(d, received),
      call: () => api.setReceived(job.id, received),
      saved,
    });
  // Nothing paid yet: one tap marks the bill received. Part paid: ask how much came, pre-filled with what is still due.
  const gotPayment = () => {
    if (m.paid > 0) {
      setPay({ text: String(m.left), bad: false });
      return;
    }
    receive(m.total, t("jd.saved.paid"));
  };
  const savePay = () => {
    const n = parseRupees(pay?.text ?? "");
    if (n === null) return setPay({ text: pay?.text ?? "", bad: true });
    setPay(null);
    const received = Math.min(m.total, m.paid + n);
    receive(
      received,
      received >= m.total ? t("jd.saved.paid") : t("jd.saved.received", { amount: money(n) }),
    );
  };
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
  const actions =
    viewer.money && m.billed ? (
      <>
        {m.left > 0 && pay ? (
          <div
            data-part="pay-ask"
            style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 100%" }}
          >
            <label htmlFor="rd-pay-amount">{t("jd.pay.received")}</label>
            <input
              id="rd-pay-amount"
              inputMode="numeric"
              value={pay.text}
              aria-invalid={pay.bad ? true : undefined}
              onChange={(e) => setPay({ text: e.target.value, bad: false })}
              onKeyDown={(e) => {
                if (e.key === "Enter") savePay();
                else if (e.key === "Escape") setPay(null);
              }}
              style={{
                minHeight: 48,
                padding: "0 12px",
                font: "inherit",
                borderRadius: "var(--r-card-inner)",
              }}
            />
            {pay.bad ? <span role="alert">{t("jd.err.amount")}</span> : null}
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={BTN} onClick={() => setPay(null)}>
                {t("jd.cancel")}
              </button>
              <button type="button" style={BTN_PRIMARY} onClick={savePay}>
                {t("jd.save")}
              </button>
            </div>
          </div>
        ) : m.left > 0 ? (
          <button type="button" style={BTN_PRIMARY} onClick={gotPayment}>
            {t("rd.job.gotPayment")}
          </button>
        ) : null}
        {onShare ? (
          <button type="button" style={BTN} onClick={onShare}>
            {t("jd.share")}
          </button>
        ) : null}
        {onPdf ? (
          <button type="button" style={BTN} onClick={onPdf}>
            {t("jd.billPdf")}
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
        ? money(m.left)
        : t("rd.job.paidFull");
  const bigLabel = !heroMoney
    ? undefined
    : !m.billed
      ? undefined
      : m.left > 0
        ? t("rd.job.still")
        : t("rd.job.paidFullLabel");

  const hero = (
    <HeroCard
      title={title}
      subtitle={subtitle}
      trailing={<SpeakButton text={heroRead} label={listen(title)} dark />}
      big={big}
      bigLabel={bigLabel}
      muted={heroMoney && !m.billed}
      actions={actions}
    >
      {heroMoney && m.billed && m.paid > 0 ? (
        <PayBar
          paid={m.paid}
          bill={m.total}
          labels={{
            paid: t("rd.job.paidOf", { amount: money(m.paid) }),
            bill: t("rd.job.billOf", { amount: money(m.total) }),
          }}
        />
      ) : null}
      {heroMoney && !m.billed ? (
        <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--on-shell-muted)" }}>
          <b>{t("rd.job.sayBillTitle")}</b> {t("rd.job.sayBillHint")}{" "}
          <q style={{ fontStyle: "normal", fontWeight: 700 }}>{t("rd.job.sayBill")}</q>
        </p>
      ) : null}
    </HeroCard>
  );

  // ---- where the money goes
  const splitTitle = t("rd.job.splitTitle");
  const split = viewer.money ? (
    <section style={SECTION} aria-label={splitTitle} data-part="split">
      <SectionHead
        title={splitTitle}
        speakText={m.billed && cost > 0 ? splitRead : t("rd.job.splitEmpty")}
        speakLabel={listen(splitTitle)}
      />
      {m.billed && cost > 0 ? (
        <div style={{ ...CARD, padding: "var(--pad-card)" }}>
          {loss ? (
            <p
              role="status"
              style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "var(--danger-text)" }}
            >
              {t("rd.job.lossLine", {
                amount: money(-(profit ?? 0)),
                parts: money(cost),
                bill: money(m.total),
              })}
            </p>
          ) : (
            <SplitBar
              parts={cost}
              profit={profit ?? 0}
              labels={{
                parts: t("rd.job.parts", { amount: money(cost) }),
                profit: t("rd.job.profit", { amount: money(profit ?? 0) }),
              }}
            />
          )}
        </div>
      ) : (
        <EmptyHint
          icon={<Icon name="package" size={20} style={undefined} />}
          title={t("rd.job.splitEmpty")}
          hint={t("rd.job.splitEmptyHint")}
          sayPhrase={t("rd.job.sayBillParts")}
        />
      )}
    </section>
  ) : null;

  // ---- work and parts
  const workTitle = t("rd.job.workTitle");
  const partsView = viewer.money ? (
    <section style={SECTION} aria-label={workTitle} data-part="parts">
      <SectionHead title={workTitle} speakText={partsRead} speakLabel={listen(workTitle)} />
      {lines.length > 0 || parts.length > 0 ? (
        <div style={CARD}>
          {m.billed
            ? lines.map((r, i) => (
                <IconRow
                  // biome-ignore lint/suspicious/noArrayIndexKey: static lines, task names may repeat
                  key={`l${i}`}
                  icon={glyph("file-text")}
                  title={r.task}
                  value={money(r.charged ?? 0)}
                />
              ))
            : null}
          {parts.map((r) => (
            <div key={r.id} data-part="part-row" style={{ display: "flex", alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <IconRow
                  icon={glyph("package")}
                  title={r.description}
                  value={money(r.amount)}
                  onClick={r.id < 0 ? undefined : () => setModal({ edit: r })}
                />
              </div>
              {r.id < 0 ? null : (
                <button
                  type="button"
                  aria-label={t("jd.part.removeAria", { name: r.description })}
                  style={{
                    width: 48,
                    height: 48,
                    border: 0,
                    background: "transparent",
                    color: "var(--muted)",
                    cursor: "pointer",
                  }}
                  onClick={() =>
                    void run({
                      patch: (d) => applyRemovePart(d, r.id),
                      call: () => api.removeCost(job.id, r.id),
                      saved: t("jd.saved.partRemoved"),
                    })
                  }
                >
                  <Icon name="x" size={18} style={undefined} />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}
      {parts.length === 0 ? (
        <EmptyHint
          icon={<Icon name="package" size={20} style={undefined} />}
          title={t("rd.job.partsEmpty")}
          hint={t("rd.job.partsEmptyHint")}
          sayPhrase={t("rd.job.sayParts")}
        />
      ) : null}
      <div style={CARD}>
        <button type="button" style={GHOST} onClick={() => setModal({ edit: null })}>
          {t("r3.myCost.add")}
        </button>
      </div>
      <PartModal
        open={modal !== null}
        edit={modal?.edit ?? null}
        onClose={() => setModal(null)}
        onSubmit={submitPart}
      />
    </section>
  ) : null;

  return (
    <div
      className="jd-main m"
      data-variant="phone"
      data-selected-job={job.id}
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      {head}
      {hero}
      {split}
      {partsView}
      <TimelineCard steps={steps} now={clock} />
      <div className="jd-work">
        {newestSpoken(detail.timeline ?? [], detail.heard_id) ? (
          <div className="jd-heard" data-part="heard">
            <div style={{ flex: 1, minWidth: 0 }}>
              <HeardLine timeline={detail.timeline ?? []} heardId={detail.heard_id} fields={said} />
            </div>
          </div>
        ) : null}
        <div className="jd-fields one">
          <EditField
            label={t("jd.field.finding")}
            display={facts.finding}
            initial={facts.finding}
            onSave={saveText("finding", "diagnosis", t("jd.saved.finding"))}
          />
          <EditField
            label={t("jd.field.work")}
            display={facts.workDone}
            initial={facts.workDone}
            onSave={saveText("work_done", "work_done", t("jd.saved.work"))}
          />
          {viewer.money ? (
            <>
              <EditField
                label={t("jd.field.amount")}
                display={m.billed ? money(m.total) : ""}
                initial={m.billed ? String(m.total) : ""}
                inputMode="numeric"
                validate={(x) => (parseRupees(x) === null ? t("jd.err.amount") : null)}
                onSave={saveAmount}
              />
              <PaymentField jobId={job.id} m={m} run={run} />
            </>
          ) : null}
        </div>
        {extras}
      </div>
      <ToastView toast={toast} />
    </div>
  );
}
