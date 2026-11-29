// The phone's bill and reminder preview sheet (en-gap-bill): the server's text, Copy, and
// WhatsApp (opens the server's wa_url). Nothing is sent from here: the person taps WhatsApp.
// BillSheet({ open, onClose, jobId, kind = "bill" }), kind "bill" | "remind".
import { useEffect, useId, useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { SheetTitle22 } from "@/components/ts/m/MTitles.jsx";
import { useBill } from "@/data/queries.js";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";

// en-gap-bill: the Bill / Reminder switch.
const SWITCH = {
  display: "flex",
  gap: "4px",
  padding: "4px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
};
const SWITCH_BUTTON = {
  flex: "1",
  height: "40px",
  borderRadius: "999px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  cursor: "pointer",
};
const SWITCH_ON = {
  ...SWITCH_BUTTON,
  background: "var(--surface)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-xs)",
};
const SWITCH_OFF = {
  ...SWITCH_BUTTON,
  background: "transparent",
  color: "var(--ink-muted)",
  boxShadow: "none",
};
// en-gap-bill: the server's text.
const TEXT = {
  padding: "14px 16px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line)",
  fontSize: "16px",
  lineHeight: "1.5",
  whiteSpace: "pre-line",
};
const NOTE = { fontSize: "15px", color: "var(--ink-muted)" };
const BUTTONS = { display: "flex", gap: "12px" };
// Not drawn: the text while it loads.
const WAITING = { ...TEXT, minHeight: "120px", color: "var(--ink-muted)" };

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The sheet: mount-safe, draws nothing while `open` is false. */
export default function BillSheet({ open, onClose, jobId, kind = "bill" }) {
  const t = useT();
  const { lang } = useLang();
  const titleId = useId();
  const [which, setWhich] = useState(kind);
  const [copied, setCopied] = useState(false);
  // The sheet opens on the button that was tapped.
  useEffect(() => {
    if (open) {
      setWhich(kind);
      setCopied(false);
    }
  }, [open, kind]);
  // The WhatsApp link carries the text in Hindi or English (the server's two).
  const query = useBill(jobId, which, { lang: lang === "hi" ? "hi" : "en", enabled: open });
  if (!open) return null;

  const bill = query.data;
  const text = bill ? pickLine(lang, bill.text) : "";
  const noPhone = bill ? !bill.wa_url : false;

  const copy = async () => {
    if (await copyText(text)) setCopied(true);
  };
  const whatsapp = () => {
    if (bill?.wa_url) window.open(bill.wa_url, "_blank", "noopener,noreferrer");
  };
  const pick = (next) => {
    setWhich(next);
    setCopied(false);
  };

  return (
    <MBottomSheet open onClose={onClose} gap="14px" labelledBy={titleId}>
      <SheetTitle22 id={titleId}>{t("gap.pm.sheet.title")}</SheetTitle22>
      <div style={SWITCH}>
        <button
          type="button"
          className="kk-btn-reset"
          aria-pressed={which === "bill" ? "true" : "false"}
          style={which === "bill" ? SWITCH_ON : SWITCH_OFF}
          onClick={() => pick("bill")}
        >
          {t("gap.pm.sheet.bill")}
        </button>
        <button
          type="button"
          className="kk-btn-reset"
          aria-pressed={which === "remind" ? "true" : "false"}
          style={which === "remind" ? SWITCH_ON : SWITCH_OFF}
          onClick={() => pick("remind")}
        >
          {t("gap.pm.sheet.remind")}
        </button>
      </div>
      {query.isError ? (
        <MErrorLine icon={query.error?.code === "network" ? "wifi-off" : "triangle-alert"}>
          {query.error?.code === "network" ? t("err.network") : t("err.notLoaded")}
        </MErrorLine>
      ) : (
        <div
          style={bill ? TEXT : WAITING}
          data-part="bill-text"
          aria-busy={bill ? undefined : "true"}
        >
          {text}
        </div>
      )}
      <span style={NOTE}>{t("gap.pm.sheet.note")}</span>
      {noPhone ? (
        <span style={NOTE} data-part="no-phone">
          {t("gap.pm.sheet.noPhone")}
        </span>
      ) : null}
      <div style={BUTTONS}>
        <MButton variant="secondary" flex icon="list" disabled={!bill} onClick={copy}>
          {copied ? t("gap.pm.sheet.copied") : t("gap.pm.sheet.copy")}
        </MButton>
        <MButton variant="primary" flex icon="send" disabled={!bill || noPhone} onClick={whatsapp}>
          {t("gap.pm.sheet.whatsapp")}
        </MButton>
      </div>
    </MBottomSheet>
  );
}
