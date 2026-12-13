import { type CSSProperties, useEffect, useState } from "react";
import { TITLE_ID } from "@/features/voice/shared.js";
import { useT } from "@/i18n/index.jsx";
import { HINT, Ic, prefersReduced, SUB } from "./VoiceFlow.tsx";

const TITLE: CSSProperties = {
  margin: "28px 0 0",
  fontSize: 24,
  fontWeight: 600,
  lineHeight: 1.25,
  textAlign: "center",
  color: "var(--on-shell)",
};
const BODY: CSSProperties = { ...HINT, margin: "12px 0 0", fontSize: 16, lineHeight: 1.5 };
const NOTE: CSSProperties = { ...SUB, margin: "10px 0 0", textAlign: "center", opacity: 0.8 };

/**
 * The mic explainer of the phone, drawn as the dark voice screen (the .kkp shell of PhoneFlow) before the browser asks.
 * Allow mic asks; the quiet button is "Not now" (closes, never opens typing) unless the caller passes `onType`
 * (the Ask page asked for the mic and has its own text box): then it is "Type instead".
 */
export default function PermissionSheet({
  onAllow,
  onClose,
  onType,
}: {
  onAllow: () => void;
  onClose: () => void;
  onType?: () => void;
}) {
  const t0 = useT();
  const t = (key: string) => t0(key, {});
  // Opens with the same reveal as the voice screen; reduced motion starts open.
  const [open, setOpen] = useState(prefersReduced());
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="kkp" data-open={open ? "true" : "false"} data-voice-flow="" data-permission="">
      <div className="kkp-top">
        <span />
        <button type="button" className="kkp-x" aria-label={t("shell.close")} onClick={onClose}>
          <Ic name="x" size={22} strokeWidth={2} />
        </button>
      </div>
      <div className="kkp-mid" style={{ justifyContent: "center", paddingBottom: 24 }}>
        <div className="kkp-orbw" aria-hidden="true" style={{ marginTop: 0 }}>
          <span className="kkp-orb">
            <Ic name="mic" size={40} strokeWidth={2} />
          </span>
        </div>
        <h2 id={TITLE_ID} style={TITLE}>
          {t("m.voice.permission.title")}
        </h2>
        <p style={BODY}>{t("m.voice.permission.body")}</p>
        <p style={NOTE}>{t("m.voice.permission.note")}</p>
      </div>
      <div className="kkp-foot">
        <div className="kkp-btns" data-on={open ? "true" : "false"}>
          <button type="button" className="kkp-vb ghost" onClick={onType ?? onClose}>
            <Ic name={onType ? "keyboard" : "x"} size={18} strokeWidth={2} />
            {onType ? t("m.voice.permission.typeInstead") : t("install.no")}
          </button>
          <button type="button" className="kkp-vb go" onClick={onAllow}>
            <Ic name="mic" size={18} strokeWidth={2} />
            {t("m.voice.permission.allow")}
          </button>
        </div>
      </div>
    </div>
  );
}
