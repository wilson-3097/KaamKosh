// The selected job in the middle of the web customer page (approved mock A2, Cards view): the header, the Still due hero
// beside the Money card, then Work and parts beside Where the money goes. The old action rail's actions live in the cards.
// Profit and loss are drawn here, inside the job, and never on a list. A technician sees no money at all.
import { type ReactNode, useEffect, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import type { BillWho } from "@/features/job/details/billPdf.ts";
import { JobMenu, type MenuItem } from "@/features/job/details/JobMenu.tsx";
import { jobMoney } from "@/features/job/details/jobMoney.ts";
import { partRows } from "@/features/job/details/MyCost.tsx";
import { type PartDraft, PartModal } from "@/features/job/details/PartModal.tsx";
import { applyAddPart, applyEditPart } from "@/features/job/details/patches.ts";
import { canDelete, DeleteDialog, useBillActions } from "@/features/job/details/RailActions.tsx";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T, Viewer } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import { newestSpoken } from "@/features/job/parts/index.ts";
import { useSpeak } from "@/features/voice/useSpeak.ts";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { dateTime, money } from "@/lib/format.js";
import { BillPdfDialog, PayDialog, RemindDialog, SpeakDialog } from "./JobDialogs.tsx";
import "./cardsCss.js";

type Dialog = "remind" | "pay" | "speak" | "pdf" | "delete" | null;
const ic = (name: string, size = 20) => (
  <Icon name={name} size={size} strokeWidth={2} style={undefined} />
);
const pct = (part: number, whole: number) =>
  whole > 0 ? Math.max(0, Math.min(100, (part / whole) * 100)) : 0;

export interface JobCardsProps {
  detail: Detail;
  viewer: Viewer;
  /** The customer's phone, for the bill. */
  phone: string | null;
  /** Above the header: the pill that brings the job list back, or the small customer header. */
  head?: ReactNode;
  /** After the cards: Details and what only a team has. */
  extras?: ReactNode;
  onDeleted: () => void;
}

export default function JobCards({
  detail,
  viewer,
  phone,
  head,
  extras,
  onDeleted,
}: JobCardsProps) {
  const t = useT() as T;
  const { lang } = useLang();
  const { job } = detail;
  const { run, toast } = useJobEdit(job.id);
  const speak = useSpeak();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [modal, setModal] = useState<{
    edit: { id: number; description: string; amount: number } | null;
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return undefined;
    const at = setTimeout(() => setNote(null), 4500);
    return () => clearTimeout(at);
  }, [note]);
  const m = jobMoney(job);
  const work = pickLine(lang, job.work);
  const name = pickField(lang, job, "customer") || t("reply.noCustomer");
  const title = work || t("voice.context.job", { n: job.number });
  const { who } = useBillActions(detail, work, phone);
  const money$ = viewer.money;
  const parts = partRows(detail, t("r3.myCost.bought"));
  const cost = Number(job.cost) || parts.reduce((n, r) => n + r.amount, 0);
  const profit = m.billed && cost > 0 ? m.total - cost : null;
  const lines = (billTable(detail, work).rows as { task: string; charged: number | null }[]).filter(
    (r) => r.charged !== null || !m.billed,
  );
  const said = newestSpoken(detail.timeline ?? [], detail.heard_id);
  const tone = !m.billed ? "open" : m.payState === "paid" ? "ok" : "warn";
  const statusIcon = !m.billed
    ? "clock"
    : m.payState === "paid"
      ? "check"
      : m.payState === "part"
        ? "coin"
        : "clock";

  // a technician hears no money
  const read = !money$
    ? t("rd.job.readNoMoney", { work: title, who: name })
    : !m.billed
      ? t("rd.job.readNoBill", { work: title, who: name })
      : m.left <= 0
        ? t("rd.job.readPaid", { work: title, who: name, bill: money(m.total) })
        : t("rd.job.readDue", {
            work: title,
            who: name,
            due: money(m.left),
            paid: money(m.paid),
            bill: money(m.total),
          });
  const readOut = () => {
    speak.toggle(read);
    setDialog("speak");
  };

  const submitPart = (part: PartDraft) => {
    const target = modal?.edit ?? null;
    if (target)
      void run({
        patch: (d: Detail) => applyEditPart(d, target.id, part.description, part.amount),
        call: () => api.editCost(job.id, target.id, part),
        saved: t("jd.saved.part"),
      });
    else
      void run({
        patch: (d: Detail) => applyAddPart(d, part.description, part.amount),
        call: () => api.addCost(job.id, part),
        saved: t("jd.saved.partAdded"),
      });
  };

  const menu: MenuItem[] = canDelete(viewer, job)
    ? [{ key: "delete", label: t("bw.delete"), danger: true, onSelect: () => setDialog("delete") }]
    : [];
  const result =
    profit === null ? (
      <span className="wa-fine">{t("wa.money.addParts")}</span>
    ) : profit > 0 ? (
      <span className="wa-chip profit">{t("wa.money.profit", { amount: money(profit) })}</span>
    ) : profit < 0 ? (
      <span className="wa-chip loss">{t("wa.money.loss", { amount: money(-profit) })}</span>
    ) : (
      <span className="wa-chip even">{t("wa.money.even")}</span>
    );

  return (
    <div className="wa-main" data-selected-job={job.id}>
      {head}
      <header className="wa-top">
        <span className={`wa-sic big ${tone}`}>{ic(statusIcon, 24)}</span>
        <div className="wa-who">
          <h2>{title}</h2>
          <span className="wa-fine">
            {[name, dateTime(lang, job.created_at || job.at)].join(" · ")}
          </span>
        </div>
        <button
          type="button"
          className="wa-btn ghost sq wa-spk"
          aria-label={t("wa.speak")}
          onClick={readOut}
        >
          {ic("volume-2")}
        </button>
        {money$ && m.billed ? (
          <button type="button" className="wa-btn ghost" onClick={() => setDialog("pdf")}>
            {ic("share", 18)}
            {t("jd.billPdf")}
          </button>
        ) : null}
        {menu.length > 0 ? <JobMenu items={menu} /> : null}
      </header>

      {money$ ? (
        <div className="wa-row">
          <section
            className="wa-due"
            key={`${m.total}:${m.left}`}
            aria-label={m.billed && m.left > 0 ? t("wa.due.still") : t("wa.due.status")}
          >
            <small>
              {!m.billed ? t("wa.due.status") : m.left > 0 ? t("wa.due.still") : t("wa.due.status")}
            </small>
            <span className="wa-big wa-num">
              {!m.billed ? t("rd.job.noBill") : m.left > 0 ? money(m.left) : t("wa.due.paid")}
            </span>
            {m.billed ? (
              <>
                <small>
                  {m.left > 0
                    ? t("wa.due.of", { amount: money(m.total) })
                    : t("wa.due.full", { amount: money(m.total) })}
                </small>
                <div className="wa-meter" aria-hidden="true">
                  <i style={{ transform: `scaleX(${pct(m.paid, m.total) / 100})` }} />
                </div>
                <div className="wa-acts">
                  {m.left > 0 ? (
                    <button type="button" className="wa-btn" onClick={() => setDialog("pay")}>
                      {ic("coin", 18)}
                      {t("rd.job.gotPayment")}
                    </button>
                  ) : null}
                  {m.left > 0 ? (
                    <button
                      type="button"
                      className="wa-btn ghost sq"
                      aria-label={t("wa.due.remind", { name })}
                      onClick={() => setDialog("remind")}
                    >
                      {ic("bell")}
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <small>
                {t("rd.job.sayBillHint")} “{t("rd.job.sayBill")}”
              </small>
            )}
          </section>
          <section className="wa-card" aria-label={t("wa.money.title")}>
            <h3>{t("wa.money.title")}</h3>
            <div className="wa-mrow">
              <span>{t("wa.money.bill")}</span>
              <b className="wa-num">{money(m.total)}</b>
            </div>
            <div className="wa-mrow">
              <span>{t("wa.money.paid")}</span>
              <b className="wa-num" style={{ color: "var(--wa-ok)" }}>
                {money(m.paid)}
              </b>
            </div>
            <div className="wa-mrow">
              <span>{t("wa.money.parts")}</span>
              <b className="wa-num">{cost > 0 ? money(cost) : t("wa.money.none")}</b>
            </div>
            <div className="wa-mrow">
              <span>{t("wa.money.result")}</span>
              {result}
            </div>
          </section>
        </div>
      ) : null}

      <div className="wa-row">
        <section className="wa-card" aria-label={t("wa.work.title")}>
          <h3>
            <span>{t("wa.work.title")}</span>
            {money$ ? (
              <button
                type="button"
                className="wa-btn ghost in-head"
                onClick={() => setModal({ edit: null })}
              >
                {ic("plus", 16)}
                {t("wa.work.add")}
              </button>
            ) : null}
          </h3>
          {lines.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static lines, task names may repeat
            <div className="wa-line" key={`l${i}`}>
              <span className="wa-sic open" style={{ width: 32, height: 32, borderRadius: 10 }}>
                {ic("wrench", 16)}
              </span>
              <span>
                <b>{r.task}</b>
              </span>
              <b className="wa-num">{money$ && r.charged !== null ? money(r.charged) : ""}</b>
              {money$ ? (
                <button
                  type="button"
                  className="wa-pen"
                  aria-label={t("wa.work.edit", { name: r.task })}
                  onClick={() => setNote(t("wa.work.editLine"))}
                >
                  {ic("pencil", 16)}
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          {money$
            ? parts.map((r) => (
                <div className="wa-line" key={`p${r.id}`}>
                  <span className="wa-sic open" style={{ width: 32, height: 32, borderRadius: 10 }}>
                    {ic("package", 16)}
                  </span>
                  <span>
                    <b>{r.description}</b>
                    <small>{t("wa.money.parts")}</small>
                  </span>
                  <b className="wa-num">{money(r.amount)}</b>
                  <button
                    type="button"
                    className="wa-pen"
                    aria-label={t("wa.work.edit", { name: r.description })}
                    onClick={() =>
                      r.id < 0 ? setNote(t("wa.work.editLine")) : setModal({ edit: r })
                    }
                  >
                    {ic("pencil", 16)}
                  </button>
                </div>
              ))
            : null}
          {said?.transcript ? (
            <div className="wa-said">
              <span style={{ color: "var(--neem-text)" }}>{ic("mic", 18)}</span>
              <span>
                <span className="wa-fine" style={{ display: "block" }}>
                  {t("wa.work.said")}
                </span>
                <q>{said.transcript}</q>
              </span>
            </div>
          ) : null}
        </section>
        {money$ ? (
          <section className="wa-card" aria-label={t("wa.split.title")}>
            <h3>{t("wa.split.title")}</h3>
            {profit !== null ? (
              <>
                <div className="wa-split" aria-hidden="true">
                  <i
                    style={{
                      width: `${Math.min(100, pct(cost, m.total))}%`,
                      background: "var(--warning-soft)",
                      outline: "1px solid var(--wa-line)",
                    }}
                  />
                  <i style={{ flex: 1, background: "var(--neem-fill)" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span className="wa-fine">
                    {t("wa.split.parts")} <b style={{ color: "var(--ink)" }}>{money(cost)}</b>
                  </span>
                  <span className="wa-fine">
                    {t("wa.split.keep")}{" "}
                    <b style={{ color: "var(--ink)" }}>{money(Math.max(0, profit))}</b>
                  </span>
                </div>
              </>
            ) : (
              <p className="wa-fine" style={{ padding: "10px 0", margin: 0 }}>
                {t("wa.split.empty")}
              </p>
            )}
            <div className="wa-mrow" style={{ marginTop: 14 }}>
              <span>{t("wa.split.collected")}</span>
              <b className="wa-num">{`${Math.round(pct(m.paid, m.total))}%`}</b>
            </div>
            {profit !== null ? (
              <div className="wa-mrow">
                <span>{t("wa.split.margin")}</span>
                <b className="wa-num">{`${Math.round(pct(Math.max(0, profit), m.total))}%`}</b>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      {extras}

      {dialog === "remind" ? (
        <RemindDialog onClose={() => setDialog(null)} jobId={job.id} name={name} amount={m.left} />
      ) : null}
      {dialog === "pay" ? (
        <PayDialog onClose={() => setDialog(null)} jobId={job.id} m={m} name={name} run={run} />
      ) : null}
      {dialog === "speak" ? (
        <SpeakDialog
          onClose={() => setDialog(null)}
          text={read}
          speaking={speak.speaking}
          stop={speak.stop}
        />
      ) : null}
      {dialog === "pdf" ? (
        <BillPdfDialog
          onClose={() => setDialog(null)}
          detail={detail}
          work={work}
          who={who as BillWho}
        />
      ) : null}
      <DeleteDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        job={job}
        onDeleted={onDeleted}
      />
      <PartModal
        open={modal !== null}
        edit={modal?.edit ?? null}
        onClose={() => setModal(null)}
        onSubmit={submitPart}
      />
      <ToastView toast={note ? { id: -1, text: note, bad: false, undo: null } : toast} />
    </div>
  );
}
