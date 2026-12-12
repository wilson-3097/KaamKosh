// The customer page's job sheet (direction B, docs/design/mobile-all-2026-12-12.html): a bottom sheet over the timeline with the
// job's money, work and parts, the latest changes and the actions. Profit or loss is not shown here: only on the full job page.
import { type PointerEvent as ReactPointerEvent, useContext, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { Meter } from "@/components/ts/m/redesign/index.ts";
import { changeRows } from "@/features/job/changeLog.js";
import { jobMoney, type MoneyJob } from "@/features/job/details/jobMoney.ts";
import { partRows } from "@/features/job/details/MyCost.tsx";
import { useBillActions } from "@/features/job/details/RailActions.tsx";
import { ToastView } from "@/features/job/details/ToastView.tsx";
import type { Detail, T } from "@/features/job/details/types.ts";
import { useJobEdit } from "@/features/job/details/useJobEdit.ts";
import { ChangeList } from "@/features/job/mobile/ChangeList.tsx";
import { useGotPayment } from "@/features/job/mobile/useGotPayment.ts";
import { type WorkLine, WorkRows } from "@/features/job/mobile/WorkParts.tsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { pickField, pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { money, shortDate } from "@/lib/format.js";
import { prefersReducedMotion } from "@/lib/motion.ts";
import type { PageJob } from "./heroData.ts";
import { stateText } from "./heroData.ts";

const SCRIM = {
  position: "absolute",
  inset: 0,
  background: "oklch(0.15 0.01 180 / 0.45)",
} as const;
const SPRING = "cubic-bezier(0.3, 1.35, 0.5, 1)";
const BTN = {
  height: 48,
  padding: 0,
  borderRadius: 24,
  border: "1px solid var(--line-a)",
  background: "var(--card)",
  color: "inherit",
  font: "inherit",
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  textDecoration: "none",
} as const;
const MAIN = {
  ...BTN,
  height: 52,
  borderRadius: 26,
  gap: 8,
  fontSize: 16,
  border: 0,
  background: "var(--neem)",
  color: "var(--neem-ink)",
} as const;
const CLOSE_PX = 100;

/** Drag the head down to close: the sheet follows the finger, resists upward (rubber band) and springs back. */
function useSwipeClose(onClose: () => void) {
  const handle = useRef<HTMLDivElement | null>(null);
  const start = useRef<number | null>(null);
  const sheet = () => handle.current?.closest<HTMLElement>('[data-part="sheet"]') ?? null;
  const calm = prefersReducedMotion();
  return {
    ref: handle,
    onPointerDown: (e: ReactPointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      start.current = e.clientY;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const el = sheet();
      if (el) el.style.transition = "none";
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const el = sheet();
      if (start.current === null || !el || calm) return;
      const d = e.clientY - start.current;
      el.style.transform = `translateY(${d > 0 ? d : -Math.min(28, Math.sqrt(-d) * 3)}px)`;
    },
    onPointerUp: (e: ReactPointerEvent) => {
      if (start.current === null) return;
      const d = e.clientY - start.current;
      start.current = null;
      const el = sheet();
      if (el && !calm) {
        el.style.transition = `transform 0.4s ${SPRING}`;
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
  const column = useColumnHost();
  const voiceCtx = useContext(VoiceContext) as { startListening?: () => void } | null;
  const startListening = () => voiceCtx?.startListening?.();
  const swipe = useSwipeClose(onClose);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const { run, toast } = useJobEdit(row.id);
  const m = jobMoney((detail?.job ?? row) as MoneyJob);
  const { pay, setPay, gotPayment, savePay } = useGotPayment(row.id, m, run);
  const work = pickLine(lang, row.work as never) as string;
  const { pdf } = useBillActions((detail ?? { job: row }) as Detail, work);
  const parts: WorkLine[] = detail
    ? partRows(detail, t("r3.myCost.bought")).map((r) => ({
        key: `p${r.id}`,
        title: r.description,
        sub: t("rd.m.parts"),
        amount: r.amount,
      }))
    : [];
  const labour: WorkLine[] =
    detail && m.billed
      ? (billTable(detail, work).rows as { task: string; charged: number | null }[])
          .filter((r) => r.charged !== null)
          .map((r, i) => ({ key: `l${i}`, title: r.task, amount: r.charged ?? 0 }))
      : [];
  const who =
    pickField(lang, row as never, "customer") || pickField(lang, detail?.job ?? {}, "customer");
  const state = stateText(t, row, owner);
  const titleId = `rd-b-title-${row.id}`;
  const asking = m.left > 0 && pay;
  const owing = owner && m.billed && m.left > 0;

  // the sheet springs up (reduced motion: it just appears)
  useEffect(() => {
    if (prefersReducedMotion()) return;
    sheetRef.current?.animate?.([{ transform: "translateY(104%)" }, { transform: "none" }], {
      duration: 650,
      easing: SPRING,
    });
  }, []);

  const tile = (label: string, value: string, color?: string) => (
    <div
      style={{
        background: "var(--paper)",
        borderRadius: "var(--r-card-inner)",
        padding: "10px 12px",
        minWidth: 0,
      }}
    >
      <small style={{ display: "block", color: "var(--muted)", fontSize: 12 }}>{label}</small>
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
  const h4 = {
    margin: "16px 0 8px",
    fontSize: 13,
    color: "var(--muted)",
    fontWeight: 700,
    letterSpacing: "0.02em",
  } as const;
  return (
    <Modal
      open
      onClose={onClose}
      host={column}
      label={undefined}
      labelledBy={titleId}
      scrim={SCRIM}
      scrimTap="close"
      scrimLabel={t("rd.b.close")}
      fallbackFocus={undefined}
    >
      <div
        ref={sheetRef}
        data-part="sheet"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "88%",
          background: "var(--paper)",
          borderRadius: "28px 28px 0 0",
          borderTop: "1px solid var(--line-a)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          ref={swipe.ref}
          data-part="job-sheet"
          onPointerDown={swipe.onPointerDown}
          onPointerMove={swipe.onPointerMove}
          onPointerUp={swipe.onPointerUp}
          onPointerCancel={swipe.onPointerUp}
          style={{
            flex: "none",
            touchAction: "none",
            cursor: "grab",
            padding: "0 18px 4px",
            position: "relative",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "block",
              width: 44,
              height: 5,
              borderRadius: 3,
              background: "oklch(0.25 0.01 180 / 0.22)",
              margin: "10px auto 6px",
            }}
          />
          <h3
            id={titleId}
            style={{ margin: "4px 48px 0 0", fontSize: 22, letterSpacing: "-0.02em" }}
          >
            {work}
          </h3>
          <small style={{ display: "block", color: "var(--muted)", fontSize: 13, marginTop: 2 }}>
            {[who, shortDate(lang, row.created_at || row.at), state].filter(Boolean).join(" · ")}
          </small>
          <button
            type="button"
            aria-label={t("rd.b.close")}
            onClick={onClose}
            style={{
              position: "absolute",
              right: 6,
              top: 14,
              width: 48,
              height: 48,
              display: "grid",
              placeItems: "center",
              color: "var(--muted)",
              border: 0,
              background: "transparent",
              cursor: "pointer",
            }}
          >
            <Icon name="x" size={20} strokeWidth={2} style={undefined} />
          </button>
        </div>

        <div
          className="kk-scroll"
          style={{ flex: 1, overflowY: "auto", padding: "4px 18px 16px", minHeight: 0 }}
        >
          {owner ? (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 8,
                }}
              >
                {tile(t("rd.b.tileBill"), m.billed ? money(m.total) : "—")}
                {tile(t("rd.b.tilePaid"), money(m.paid), "var(--ok)")}
                {tile(
                  t("rd.b.tileDue"),
                  money(m.left),
                  m.left > 0 ? "var(--warn)" : "var(--muted)",
                )}
              </div>
              <div style={{ marginTop: 12 }}>
                <Meter pct={m.billed ? (m.paid / m.total) * 100 : 0} />
              </div>
              {detail ? (
                <>
                  <h4 style={h4}>{t("rd.job.workTitle")}</h4>
                  <WorkRows t={t} labour={labour} parts={parts} />
                </>
              ) : null}
            </>
          ) : null}
          {detail ? (
            changeRows(detail.log).length > 0 ? (
              <>
                <h4 style={h4}>{t("rd.m.latest")}</h4>
                <ChangeList detail={detail} limit={2} />
              </>
            ) : null
          ) : (
            <p role="status">{t("rd.b.loading")}</p>
          )}
          <ToastView toast={toast} />
        </div>

        <div
          style={{
            flex: "none",
            padding: "10px 18px 18px",
            borderTop: "1px solid var(--line-a)",
            background: "var(--paper)",
            display: "grid",
            gap: 8,
          }}
        >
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
                  border: "1px solid var(--line-a-strong)",
                }}
              />
              {pay.bad ? <span role="alert">{t("jd.err.amount")}</span> : null}
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" style={{ ...BTN, flex: 1 }} onClick={() => setPay(null)}>
                  {t("jd.cancel")}
                </button>
                <button type="button" style={{ ...MAIN, flex: 1 }} onClick={savePay}>
                  {t("jd.save")}
                </button>
              </div>
            </div>
          ) : owner && !m.billed ? (
            <button type="button" style={MAIN} onClick={() => startListening()}>
              <Icon name="mic" size={20} strokeWidth={2.25} style={undefined} />
              {t("rd.job.sayBillTitle")}
            </button>
          ) : owing ? (
            <button type="button" style={MAIN} onClick={gotPayment}>
              <Icon name="coin" size={20} strokeWidth={2.25} style={undefined} />
              {t("rd.job.gotPayment")}
            </button>
          ) : null}
          {owner && m.billed ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              <button
                type="button"
                style={{ ...BTN, opacity: owing ? 1 : 0.4 }}
                onClick={onRemind}
                disabled={!owing}
              >
                <Icon name="bell" size={20} strokeWidth={2} style={undefined} />
                {t("rd.b.remind")}
              </button>
              <button type="button" style={BTN} onClick={onShare}>
                <Icon name="share" size={20} strokeWidth={2} style={undefined} />
                {t("jd.share")}
              </button>
              <button type="button" style={BTN} onClick={pdf} disabled={!detail}>
                <Icon name="file-text" size={20} strokeWidth={2} style={undefined} />
                {t("jd.billPdf")}
              </button>
            </div>
          ) : null}
          <Link
            to={`/jobs/${row.id}`}
            style={{
              height: 44,
              color: "var(--neem)",
              fontWeight: 700,
              fontSize: 14,
              display: "flex",
              gap: 4,
              alignItems: "center",
              justifyContent: "center",
              textDecoration: "none",
            }}
          >
            {t("rd.b.openFull")}
            <Icon name="chevron-right" size={20} strokeWidth={2.25} style={undefined} />
          </Link>
        </div>
      </div>
    </Modal>
  );
}
