// The web job page's money area in the redesign: the dark hero (still due, paid bar, actions), where the money goes, and
// work and parts. Same writes as the phone's MobileJobMain, laid out for the desktop; the rail keeps its own actions.
import { type CSSProperties, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { SaveButton } from "@/components/ts/index.js";
import {
  EmptyHint,
  HeroCard,
  IconRow,
  PayBar,
  SectionHead,
  SpeakButton,
  SplitBar,
} from "@/components/ts/m/redesign/index.ts";
import BillDialog from "@/features/bill/web/BillDialog.jsx";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import type { JobMoney } from "./jobMoney.ts";
import { partRows } from "./MyCost.tsx";
import { type PartDraft, PartModal, parseRupees } from "./PartModal.tsx";
import { applyAddPart, applyEditPart, applyReceived, applyRemovePart } from "./patches.ts";
import { useBillActions } from "./RailActions.tsx";
import type { Detail, T, Viewer } from "./types.ts";
import type { Edit } from "./useJobEdit.ts";

const CARD: CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  overflow: "hidden",
};
const SECTION: CSSProperties = { display: "flex", flexDirection: "column", gap: 10, minWidth: 0 };
const BTN: CSSProperties = {
  minHeight: 44,
  padding: "0 16px",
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
const ICON_BTN: CSSProperties = {
  width: 44,
  height: 44,
  border: 0,
  background: "transparent",
  color: "var(--muted)",
  cursor: "pointer",
};

const glyph = (name: string) => (
  <span style={CHIP}>
    <Icon name={name} size={18} strokeWidth={2} style={undefined} />
  </span>
);
const hint = (name: string) => <Icon name={name} size={20} strokeWidth={2} style={undefined} />;

export interface WebMoneyProps {
  detail: Detail;
  viewer: Viewer;
  m: JobMoney;
  run: (e: Edit) => Promise<boolean>;
  title: string;
  who: string;
  subtitle: string;
  work: string;
  /** Task lines of the bill that carry a price. */
  lines: { task: string; charged: number | null }[];
}

export function WebMoney({
  detail,
  viewer,
  m,
  run,
  title,
  who,
  subtitle,
  work,
  lines,
}: WebMoneyProps) {
  const t = useT() as T;
  const { job } = detail;
  const { pdf } = useBillActions(detail, work);
  const [dialog, setDialog] = useState<"bill" | "remind" | null>(null);
  const [pay, setPay] = useState<{ text: string; bad: boolean } | null>(null);
  const [modal, setModal] = useState<{
    edit: { id: number; description: string; amount: number } | null;
  } | null>(null);
  const parts = partRows(detail, t("r3.myCost.bought"));
  const cost = Number(job.cost) || parts.reduce((n, r) => n + r.amount, 0);
  const profit = m.billed ? m.total - cost : null;
  const loss = profit !== null && cost > 0 && profit < 0;

  const receive = (received: number, saved: string) =>
    run({
      patch: (d) => applyReceived(d, received),
      call: () => api.setReceived(job.id, received),
      saved,
    });
  // Nothing paid yet: one tap marks the bill received. Part paid: ask how much came, pre-filled with what is still due.
  const gotPayment = () => {
    if (m.paid > 0) return setPay({ text: String(m.left), bad: false });
    void receive(m.total, t("jd.saved.paid"));
  };
  const savePay = async () => {
    const n = parseRupees(pay?.text ?? "");
    if (n === null) return setPay({ text: pay?.text ?? "", bad: true });
    const received = Math.min(m.total, m.paid + n);
    await receive(
      received,
      received >= m.total ? t("jd.saved.paid") : t("jd.saved.received", { amount: money(n) }),
    );
    // leave the green tick on screen a moment before the field closes
    setTimeout(() => setPay(null), 1400);
  };
  const submitPart = (part: PartDraft) => {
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
  const listen = (x: string) => t("rd.job.listen", { title: x });

  const money$ = viewer.money;
  const big = !money$
    ? undefined
    : !m.billed
      ? t("rd.job.noBill")
      : m.left > 0
        ? money(m.left)
        : t("rd.job.paidFull");
  const bigLabel =
    !money$ || !m.billed ? undefined : m.left > 0 ? t("rd.job.still") : t("rd.job.paidFullLabel");

  const actions =
    money$ && m.billed ? (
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
                if (e.key === "Escape") setPay(null);
              }}
              style={{
                minHeight: 44,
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
              <SaveButton onSave={savePay}>{t("jd.save")}</SaveButton>
            </div>
          </div>
        ) : m.left > 0 ? (
          <button type="button" style={BTN_PRIMARY} onClick={gotPayment}>
            {t("rd.job.gotPayment")}
          </button>
        ) : null}
        <button type="button" style={BTN} onClick={() => setDialog("bill")}>
          {t("jd.share")}
        </button>
        <button type="button" style={BTN} onClick={pdf}>
          {t("jd.billPdf")}
        </button>
        {m.left > 0 ? (
          <button type="button" style={BTN} onClick={() => setDialog("remind")}>
            {t("r3.job.remind")}
          </button>
        ) : null}
      </>
    ) : undefined;

  const splitTitle = t("rd.job.splitTitle");
  const workTitle = t("rd.job.workTitle");
  const splitOn = m.billed && cost > 0;

  return (
    <>
      {/* a new figure (an edit, a payment) remounts the hero, so the wipe plays again on the changed total */}
      <div className="kk-wipe" key={`${m.total}:${m.left}`}>
        <HeroCard
          title={title}
          subtitle={subtitle}
          trailing={<SpeakButton text={heroRead} label={listen(title)} dark />}
          big={big}
          bigLabel={bigLabel}
          muted={money$ && !m.billed}
          actions={actions}
        >
          {money$ && m.billed && m.paid > 0 ? (
            <PayBar
              paid={m.paid}
              bill={m.total}
              labels={{
                paid: t("rd.job.paidOf", { amount: money(m.paid) }),
                bill: t("rd.job.billOf", { amount: money(m.total) }),
              }}
            />
          ) : null}
          {money$ && !m.billed ? (
            <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--on-shell-muted)" }}>
              <b>{t("rd.job.sayBillTitle")}</b> {t("rd.job.sayBillHint")}{" "}
              <q style={{ fontStyle: "normal", fontWeight: 700 }}>{t("rd.job.sayBill")}</q>
            </p>
          ) : null}
        </HeroCard>
      </div>
      {money$ ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 16,
            alignItems: "start",
          }}
        >
          <section style={SECTION} aria-label={splitTitle} data-part="split">
            <SectionHead
              title={splitTitle}
              speakText={splitOn ? splitRead : t("rd.job.splitEmpty")}
              speakLabel={listen(splitTitle)}
            />
            {splitOn ? (
              <div style={{ ...CARD, padding: "var(--pad-card)" }}>
                {loss ? (
                  <p
                    role="status"
                    style={{
                      margin: 0,
                      fontSize: 14,
                      fontWeight: 600,
                      color: "var(--danger-text)",
                    }}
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
                icon={hint("package")}
                title={t("rd.job.splitEmpty")}
                hint={t("rd.job.splitEmptyHint")}
                sayPhrase={t("rd.job.sayBillParts")}
              />
            )}
          </section>
          <section style={SECTION} aria-label={workTitle} data-part="my-cost">
            <SectionHead title={workTitle} speakText={partsRead} speakLabel={listen(workTitle)} />
            {lines.length > 0 || parts.length > 0 ? (
              <div style={CARD} data-part="bill">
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
                  <div
                    key={r.id}
                    data-part="part-row"
                    style={{ display: "flex", alignItems: "center" }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <IconRow
                        icon={glyph("package")}
                        title={r.description}
                        value={money(r.amount)}
                      />
                    </div>
                    {r.id < 0 ? null : (
                      <>
                        <button
                          type="button"
                          style={ICON_BTN}
                          aria-label={t("jd.part.editAria", { name: r.description })}
                          onClick={() => setModal({ edit: r })}
                        >
                          <Icon name="pencil" size={16} style={undefined} />
                        </button>
                        <button
                          type="button"
                          style={ICON_BTN}
                          aria-label={t("jd.part.removeAria", { name: r.description })}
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
                      </>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
            {parts.length === 0 ? (
              <EmptyHint
                icon={hint("package")}
                title={t("rd.job.partsEmpty")}
                hint={t("rd.job.partsEmptyHint")}
                sayPhrase={t("rd.job.sayParts")}
              />
            ) : null}
            <div style={CARD}>
              <button
                type="button"
                className="jd-btn sm"
                style={{ margin: "var(--pad-card)" }}
                onClick={() => setModal({ edit: null })}
              >
                <Icon name="plus" size={16} style={undefined} />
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
        </div>
      ) : null}
      {dialog ? (
        <BillDialog open onClose={() => setDialog(null)} jobId={job.id} kind={dialog} />
      ) : null}
    </>
  );
}
