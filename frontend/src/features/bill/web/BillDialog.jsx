// The web's bill and reminder preview (en-gap-web-bill): the message the server wrote, shown as it
// is, with Copy and Open WhatsApp. The server sends nothing; the app opens `wa_url` or copies the
// text. Contract: BillDialog({ open, onClose, jobId, kind = "bill" }), kind "bill" | "remind".
import { useEffect, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM_WEB } from "@/components/ts/tokens.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useBill, useJob } from "@/data/queries.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";

// en-gap-web-bill: the scrim and the dialog over the page. `fixed` where the artboard says
// `absolute`, so they hold while the page scrolls.
const SCRIM = { position: "fixed", inset: "0", background: SCRIM_WEB };
const DIALOG = {
  position: "fixed",
  top: "140px",
  left: "0",
  right: "0",
  margin: "0 auto",
  width: "min(520px, calc(100% - 32px))",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "24px",
  boxSizing: "border-box",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  fontFamily:
    "Inter, 'Noto Sans Devanagari', 'Noto Sans Kannada', 'Noto Sans Bengali', 'Noto Sans Tamil', system-ui, sans-serif",
  color: "var(--ink)",
};
const HEAD = { display: "flex", alignItems: "center", justifyContent: "space-between" };
const TITLE = { margin: "0", fontSize: "20px", fontWeight: "600" };
const TABS = {
  display: "inline-flex",
  gap: "2px",
  padding: "4px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const TAB_BASE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 12px",
  borderRadius: "6px",
  boxSizing: "border-box",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
  border: "0",
};
const TAB_ON = {
  ...TAB_BASE,
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
};
const TAB_OFF = {
  ...TAB_BASE,
  background: "transparent",
  boxShadow: "none",
  color: "var(--ink-muted)",
};
const TEXT = {
  padding: "14px 16px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
  fontSize: "14px",
  lineHeight: "1.6",
  whiteSpace: "pre-line",
};
const NOTE = { fontSize: "13px", color: "var(--ink-muted)" };
const ROW = { display: "flex", justifyContent: "flex-end", gap: "8px" };
const TITLE_ID = "bill-dialog-title";

/**
 * Opens on `kind`; the Bill and Reminder tabs switch it. The preview is read only while the dialog
 * is open. A customer with no phone has no `wa_url`: the dialog says so and keeps Copy.
 */
export default function BillDialog({ open, onClose, jobId, kind = "bill" }) {
  const t = useT();
  const { lang } = useLang();
  const host = useColumnHost();
  const [tab, setTab] = useState(kind);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (open) {
      setTab(kind);
      setCopied(false);
    }
  }, [open, kind]);
  // The WhatsApp link carries the Hindi text only on a Hindi screen; the other four read English.
  const bill = useBill(jobId, tab, {
    lang: lang === "hi" ? "hi" : undefined,
    enabled: Boolean(open),
  });
  const job = useJob(open ? jobId : null).data?.job;
  const text = bill.data ? pickLine(lang, bill.data.text) : "";
  const jobName = job ? `${job.number} ${job.customer ?? ""}`.trim() : "";
  const waUrl = bill.data?.wa_url ?? null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} host={host} labelledBy={TITLE_ID} scrim={SCRIM}>
      <div style={DIALOG}>
        <div style={HEAD}>
          <h2 id={TITLE_ID} style={TITLE}>
            {t(tab === "remind" ? "gap.pw.dlg.remind" : "gap.pw.dlg.bill", { job: jobName })}
          </h2>
          {/* biome-ignore lint/a11y/useSemanticElements: a pill group as drawn */}
          <div role="group" aria-label={t("gap.pw.dlg.tabs")} style={TABS}>
            <button
              type="button"
              aria-pressed={tab === "bill"}
              onClick={() => setTab("bill")}
              style={tab === "bill" ? TAB_ON : TAB_OFF}
            >
              <Icon
                name="list"
                size={16}
                stroke={tab === "bill" ? "var(--ink)" : "var(--ink-muted)"}
                strokeWidth={1.75}
              />
              {t("gap.pw.dlg.tabBill")}
            </button>
            <button
              type="button"
              aria-pressed={tab === "remind"}
              onClick={() => setTab("remind")}
              style={tab === "remind" ? TAB_ON : TAB_OFF}
            >
              <Icon
                name="clock"
                size={16}
                stroke={tab === "remind" ? "var(--ink)" : "var(--ink-muted)"}
                strokeWidth={1.75}
              />
              {t("gap.pw.dlg.tabRemind")}
            </button>
          </div>
        </div>
        {bill.isError ? (
          <span role="alert" style={{ ...NOTE, color: "var(--danger-text)" }}>
            {t("err.notLoaded")}
          </span>
        ) : (
          <div style={TEXT} aria-busy={bill.isLoading ? "true" : undefined}>
            {bill.isLoading ? t("gap.pw.dlg.loading") : text}
          </div>
        )}
        <span style={NOTE}>{t("gap.pw.dlg.note")}</span>
        {bill.data && !waUrl ? <span style={NOTE}>{t("gap.pw.dlg.noPhone")}</span> : null}
        <div style={ROW}>
          <WButton variant="ghost" onClick={onClose}>
            {t("action.cancel")}
          </WButton>
          <WButton icon="list" disabled={!text} onClick={copy}>
            {copied ? t("gap.pw.dlg.copied") : t("gap.pw.dlg.copy")}
          </WButton>
          {waUrl ? (
            <WButton
              variant="primary"
              icon="send"
              onClick={() => window.open(waUrl, "_blank", "noopener,noreferrer")}
            >
              {t("gap.pw.dlg.whatsapp")}
            </WButton>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
