import { useEffect, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM_WEB } from "@/components/ts/tokens.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";
import { focusComposer } from "./composerFocus.js";

// web-mic-permission: the scrim and the dialog over the page. `fixed` where the artboard says
// `absolute`, so they hold while the page scrolls.
const SCRIM = { position: "fixed", inset: "0", background: SCRIM_WEB };
const DIALOG = {
  position: "fixed",
  top: "180px",
  left: "0",
  right: "0",
  margin: "0 auto",
  width: "min(480px, calc(100% - 32px))",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "28px",
  boxSizing: "border-box",
  boxShadow: "var(--shadow-md)",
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
  background: "var(--primary-soft)",
  border: "1px solid var(--primary-line)",
};
const TITLE = { margin: "0", fontSize: "20px", fontWeight: "600" };
const BODY = {
  margin: "0",
  fontSize: "15px",
  lineHeight: "1.55",
  color: "var(--ink-muted)",
};
const ROW = { display: "flex", justifyContent: "flex-end", gap: "8px" };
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
          <Icon name="mic" size={28} stroke="var(--primary-text)" strokeWidth={1.75} />
        </span>
        <h2 id={TITLE_ID} style={TITLE}>
          {t("w.voice.mic.title")}
        </h2>
        <p style={BODY}>{t("w.voice.mic.body")}</p>
        <div style={ROW}>
          <WButton variant="secondary" size={40} icon="keyboard" onClick={typeInstead}>
            {t("w.voice.mic.type")}
          </WButton>
          <WButton variant="primary" size={40} icon="mic" onClick={voice.allowMic}>
            {t("w.voice.mic.allow")}
          </WButton>
        </div>
      </div>
    </Modal>
  );
}
