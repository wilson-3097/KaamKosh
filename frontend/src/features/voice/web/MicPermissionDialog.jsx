import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { DARK_VARS } from "@/components/ts/w/dark/Panel.jsx";
import { BTN, GO } from "@/features/voice/mobile/VoiceFlow.tsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";
import { focusComposer } from "./composerFocus.js";

// web-mic-permission: the scrim and the dialog over the page. `fixed` where the artboard says
// `absolute`, so they hold while the page scrolls.
const SCRIM = { position: "fixed", inset: "0", background: "rgba(6,14,11,0.62)" };
const DIALOG = {
  position: "fixed",
  top: "180px",
  left: "0",
  right: "0",
  margin: "0 auto",
  width: "min(480px, calc(100% - 32px))",
  ...DARK_VARS,
  background: "var(--shell)",
  color: "var(--on-shell)",
  border: "1px solid var(--line-a-dark)",
  borderRadius: "24px",
  padding: "28px",
  boxSizing: "border-box",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  fontFamily: "Inter, 'Noto Sans Devanagari', system-ui, sans-serif",
};
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  borderRadius: "999px",
  background: "var(--primary)",
  color: "#ffffff",
};
const TITLE = { margin: "0", fontSize: "20px", fontWeight: "600" };
const BODY = {
  margin: "0",
  fontSize: "15px",
  lineHeight: "1.55",
  color: "var(--on-shell-muted)",
};
const ROW = { display: "flex", justifyContent: "flex-end", gap: "8px" };
const BTN_48 = { ...BTN, height: 48, borderRadius: 24, flex: "1 1 0", fontSize: 15 };
const GO_48 = { ...GO, height: 48, borderRadius: 24, flex: "1 1 0", fontSize: 15 };
const TITLE_ID = "voice-mic-title";

/**
 * The web mic explainer, shown while the voice loop is in phase "permission". Allow mic opens the
 * mic (the browser asks next); Type instead and Escape close it and put the keyboard in the panel's
 * text box. Mounted by WebShell.
 */
export default function MicPermissionDialog() {
  const voice = useVoice();
  const t = useT();
  const host = useColumnHost();
  const open = voice.phase === "permission";
  const typing = useRef(false);
  // After Allow the browser's own prompt is up (often a small chip by the address bar): say so, or it looks stuck.
  const [clicked, setAsked] = useState(false);
  const asked = clicked || Boolean(voice.micWaiting);
  useEffect(() => {
    if (!open) setAsked(false);
  }, [open]);
  function allow() {
    setAsked(true);
    voice.allowMic();
  }

  function typeInstead() {
    typing.current = true;
    voice.typeInstead({ openTyping: false });
  }

  // The dialog hands focus back to what had it before; the keyboard goes to the text box after that.
  useEffect(() => {
    if (open || !typing.current) return undefined;
    typing.current = false;
    const timer = setTimeout(focusComposer, 0);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={typeInstead}
      host={host}
      labelledBy={TITLE_ID}
      scrim={SCRIM}
      scrimTap="none"
    >
      <div style={DIALOG}>
        <span aria-hidden="true" style={CHIP}>
          <Icon name="mic" size={28} stroke="#ffffff" strokeWidth={1.75} />
        </span>
        <h2 id={TITLE_ID} style={TITLE}>
          {t(asked ? "m.voice.permission.waitTitle" : "w.voice.mic.title")}
        </h2>
        <p style={BODY} aria-live="polite">
          {t(asked ? "m.voice.permission.waitBody" : "w.voice.mic.body")}
        </p>
        <div style={ROW}>
          <button type="button" style={BTN_48} onClick={typeInstead}>
            <Icon name="keyboard" size={18} stroke="currentColor" strokeWidth={2} />
            {t("w.voice.mic.type")}
          </button>
          <button type="button" style={GO_48} onClick={allow} disabled={asked} aria-busy={asked}>
            <Icon name="mic" size={18} stroke="currentColor" strokeWidth={2} />
            {t(asked ? "m.voice.permission.waiting" : "w.voice.mic.allow")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
