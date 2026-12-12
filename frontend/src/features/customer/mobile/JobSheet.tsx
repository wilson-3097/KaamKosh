// The customer page's job sheet (direction B): a bottom sheet over the timeline with the job's money, work and parts, the
// latest changes and the actions. Profit or loss is shown here (and on the full job page), never on lists.
import { type PointerEvent as ReactPointerEvent, useRef } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import {
  EmptyHint,
  IconRow,
  PayBar,
  SectionHead,
  SpeakButton,
} from "@/components/ts/m/redesign/index.ts";
import { jobMoney, type MoneyJob } from "@/features/job/details/jobMoney.ts";
import { partRows } from "@/features/job/details/MyCost.tsx";
import { useBillActions } from "@/features/job/details/RailActions.tsx";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import { ChangesSection } from "@/features/job/mobile/ChangesSection.tsx";
import { hasProfit, ProfitView } from "@/features/job/mobile/ProfitView.tsx";
import { useGotPayment } from "@/features/job/mobile/useGotPayment.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { dateTime, money } from "@/lib/format.js";
import { prefersReducedMotion } from "@/lib/motion.ts";
import { payState } from "../view.js";
import { jobsSay } from "./CustomerSections.tsx";
import type { PageJob } from "./heroData.ts";

const CARD = {
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  overflow: "hidden",
} as const;
const BTN = {
  minHeight: 48,
  padding: "0 16px",
  borderRadius: 999,
  border: "1px solid var(--line-a)",
  background: "var(--card)",
  color: "inherit",
  font: "inherit",
  fontWeight: 600,
  fontSize: 14,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  textDecoration: "none",
} as const;
const PRIMARY = {
  ...BTN,
  flex: 1,
  border: 0,
  background: "var(--neem)",
  color: "var(--neem-ink)",
  fontWeight: 700,
} as const;
const CLOSE_PX = 90;

/** Swipe down on the handle closes; the sheet follows the finger at a reduced rate and springs back (reduced motion: no movement). */
function useSwipeClose(onClose: () => void) {
  const handle = useRef<HTMLDivElement | null>(null);
  const start = useRef<number | null>(null);
  const sheet = () => handle.current?.closest<HTMLElement>('[data-part="sheet"]') ?? null;
  const calm = prefersReducedMotion();
  return {
    ref: handle,
    onPointerDown: (e: ReactPointerEvent) => {
      start.current = e.clientY;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const el = sheet();
      if (el) el.style.transition = "none";
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const el = sheet();
      if (start.current === null || !el || calm) return;
      const d = e.clientY - start.current;
      el.style.transform = `translateY(${d > 0 ? d * 0.6 : d * 0.15}px)`;
    },
    onPointerUp: (e: ReactPointerEvent) => {
      if (start.current === null) return;
      const d = e.clientY - start.current;
      start.current = null;
      const el = sheet();
      if (el && !calm) {
        el.style.transition = "transform var(--dur-panel) var(--ease-spring)";
        el.style.transform = "";
      }
      if (d > CLOSE_PX) onClose();
    },
  };
}

export function JobSheet({
  row,
  detail,
  owner,
  onClose,
  onRemind,
  onShare,
}: {
  row: PageJob;
  /** The full job (parts, changes); null while it loads. */
  detail: Detail | null | undefined;
  owner: boolean;
  onClose: () => void;
  onRemind: () => void;
  onShare: () => void;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const swipe = useSwipeClose(onClose);
  const { run, toast } = useJobEdit(row.id);
  const m = jobMoney((detail?.job ?? row) as MoneyJob);
  const { pay, setPay, gotPayment, savePay } = useGotPayment(row.id, m, run);
  const work = pickLine(lang, row.work as never) as string;
  const { pdf } = useBillActions((detail ?? { job: row }) as Detail, work);
  const parts = detail ? partRows(detail, t("r3.myCost.bought")) : [];
  const lines = detail
    ? (billTable(detail, work).rows as { task: string; charged: number | null }[]).filter(
        (r) => r.charged !== null,
      )
    : [];
  const cost = Number(detail?.job.cost ?? row.cost) || parts.reduce((n, r) => n + r.amount, 0);
  const pay$ = owner ? payState(row) : null;
  const state = pay$ ? t(pay$.key) : t(`status.${row.status}`);
  const titleId = `rd-b-title-${row.id}`;
  const read = jobsSay(t, lang, [row], owner);
  const tile = (label: string, value: string) => (
    <div
      style={{
        background: "var(--card)",
        border: "1px solid var(--line-a)",
        borderRadius: "var(--r-card-inner)",
        padding: 12,
        minWidth: 0,
      }}
    >
      <small style={{ display: "block", color: "var(--muted)", fontSize: 12 }}>{label}</small>
      <b style={{ fontSize: 17, fontVariantNumeric: "tabular-nums" }}>{value}</b>
    </div>
  );
  const asking = m.left > 0 && pay;
  return (
    <MBottomSheet
      open
      onClose={onClose}
      labelledBy={titleId}
      label={undefined}
      host={undefined}
      fallbackFocus={undefined}
      scrimLabel={t("rd.b.close")}
    >
      <div
        data-part="job-sheet"
        style={{ display: "flex", flexDirection: "column", gap: 14, paddingBottom: 8 }}
      >
        <div
          ref={swipe.ref}
          aria-hidden="true"
          onPointerDown={swipe.onPointerDown}
          onPointerMove={swipe.onPointerMove}
          onPointerUp={swipe.onPointerUp}
          onPointerCancel={swipe.onPointerUp}
          style={{ height: 24, margin: "-8px 0 -10px", touchAction: "none", cursor: "grab" }}
        />
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 id={titleId} style={{ margin: 0, fontSize: 22, letterSpacing: "-0.02em" }}>
              {work}
            </h3>
            <small style={{ color: "var(--muted)", fontSize: 13 }}>
              {t("cp.jobLine", { no: row.number, day: dateTime(lang, row.created_at || row.at) })} ·{" "}
              {state}
            </small>
          </div>
          <SpeakButton text={read} label={t("rd.b.read")} />
          <button
            type="button"
            aria-label={t("rd.b.close")}
            onClick={onClose}
            style={{ ...BTN, width: 48, padding: 0, border: 0, background: "transparent" }}
          >
            <Icon name="x" size={20} strokeWidth={2} style={undefined} />
          </button>
        </div>

        {owner ? (
          m.billed ? (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {tile(t("rd.b.tileBill"), money(m.total))}
                {tile(t("rd.b.tilePaid"), money(m.paid))}
                {tile(t("rd.b.tileDue"), m.left > 0 ? money(m.left) : t("rd.b.nil"))}
              </div>
              {m.paid > 0 ? (
                <PayBar
                  paid={m.paid}
                  bill={m.total}
                  labels={{
                    paid: t("rd.job.paidOf", { amount: money(m.paid) }),
                    bill: t("rd.job.billOf", { amount: money(m.total) }),
                  }}
                />
              ) : null}
            </>
          ) : (
            <EmptyHint
              icon={<Icon name="wallet" size={20} strokeWidth={2} style={undefined} />}
              title={t("rd.b.noBillTitle")}
              hint={t("rd.job.sayBillHint")}
              sayPhrase={t("rd.job.sayBill")}
            />
          )
        ) : null}

        {owner && detail ? (
          <section aria-label={t("rd.job.workTitle")} style={{ display: "grid", gap: 10 }}>
            <SectionHead title={t("rd.job.workTitle")} />
            {lines.length > 0 || parts.length > 0 ? (
              <div style={CARD}>
                {m.billed
                  ? lines.map((r, i) => (
                      <IconRow
                        // biome-ignore lint/suspicious/noArrayIndexKey: static lines, task names may repeat
                        key={`l${i}`}
                        icon={<Icon name="file-text" size={18} strokeWidth={2} style={undefined} />}
                        title={r.task}
                        value={money(r.charged ?? 0)}
                      />
                    ))
                  : null}
                {parts.map((r) => (
                  <IconRow
                    key={r.id}
                    icon={<Icon name="package" size={18} strokeWidth={2} style={undefined} />}
                    title={r.description}
                    value={money(r.amount)}
                  />
                ))}
              </div>
            ) : null}
            {parts.length === 0 ? (
              <EmptyHint
                icon={<Icon name="package" size={20} strokeWidth={2} style={undefined} />}
                title={t("rd.job.partsEmpty")}
                hint={t("rd.job.partsEmptyHint")}
                sayPhrase={t("rd.job.sayParts")}
              />
            ) : null}
            {m.billed ? (
              hasProfit(m.total, cost) ? (
                <div style={{ ...CARD, padding: "var(--pad-card)" }}>
                  <ProfitView bill={m.total} cost={cost} />
                </div>
              ) : (
                <EmptyHint
                  icon={<Icon name="package" size={20} strokeWidth={2} style={undefined} />}
                  title={t("rd.job.splitEmpty")}
                  hint={t("rd.job.splitEmptyHint")}
                  sayPhrase={t("rd.job.sayBillParts")}
                />
              )
            ) : null}
          </section>
        ) : null}

        {detail ? <ChangesSection detail={detail} /> : <p role="status">{t("rd.b.loading")}</p>}

        {asking ? (
          <div data-part="pay-ask" style={{ display: "grid", gap: 8 }}>
            <label htmlFor="rd-b-pay">{t("jd.pay.received")}</label>
            <input
              id="rd-b-pay"
              inputMode="numeric"
              value={pay.text}
              aria-invalid={pay.bad ? true : undefined}
              onChange={(e) => setPay({ text: e.target.value, bad: false })}
              onKeyDown={(e) => {
                if (e.key === "Enter") savePay();
                else if (e.key === "Escape") {
                  e.stopPropagation();
                  setPay(null);
                }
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
              <button type="button" style={PRIMARY} onClick={savePay}>
                {t("jd.save")}
              </button>
            </div>
          </div>
        ) : null}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {owner && m.billed && m.left > 0 && !asking ? (
            <button type="button" style={PRIMARY} onClick={gotPayment}>
              {t("rd.job.gotPayment")}
            </button>
          ) : null}
          {owner && m.billed && m.left > 0 ? (
            <button type="button" style={BTN} onClick={onRemind}>
              <Icon name="bell" size={18} strokeWidth={2} style={undefined} />
              {t("rd.b.remind")}
            </button>
          ) : null}
          {owner && m.billed ? (
            <>
              <button type="button" style={BTN} onClick={onShare}>
                {t("jd.share")}
              </button>
              <button type="button" style={BTN} onClick={pdf} disabled={!detail}>
                {t("jd.billPdf")}
              </button>
            </>
          ) : null}
          <Link to={`/jobs/${row.id}`} style={{ ...BTN, flex: "1 1 100%" }}>
            {t("rd.b.openFull")}
            <Icon name="chevron-right" size={18} strokeWidth={2} style={undefined} />
          </Link>
        </div>
        <ToastView toast={toast} />
      </div>
    </MBottomSheet>
  );
}
