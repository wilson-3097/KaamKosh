import { useEffect, useRef, useState } from "react";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MTextArea } from "@/components/ts/m/MField.jsx";
import { DarkComposer } from "@/components/ts/w/dark/DarkComposer.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const TAP = {
  display: "block",
  width: "100%",
  padding: "0",
  border: "0",
  background: "none",
  color: "inherit",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
};
const EDITOR = { display: "flex", flexDirection: "column", gap: "8px" };
const ROW = { display: "flex", alignItems: "center", gap: "8px" };
const CLOSE = {
  alignSelf: "flex-start",
  padding: "4px 0",
  border: "0",
  background: "none",
  color: "inherit",
  font: "inherit",
  fontSize: "13px",
  textDecoration: "underline",
  cursor: "pointer",
};

/**
 * HeardEdit({ text, dark, children })
 * The "Heard" sentence (`children`) as a tap target. A tap opens `text` in a small editor, prefilled; Resend
 * sends the corrected sentence (resendHeard: a held one is cancelled first, so nothing is saved twice).
 * While the editor is open the read-back's countdown stands still; closing it resumes the countdown.
 * `dark` draws the web panel's composer, otherwise the phone's text box.
 */
export default function HeardEdit({ text, dark = false, children }) {
  const t = useT();
  const { resendHeard, setHeardEditing } = useVoice();
  const [draft, setDraft] = useState(null);
  const box = useRef(null);
  const open = draft !== null;
  useEffect(() => {
    if (!open) return;
    setHeardEditing(true);
    box.current?.focus();
    return () => setHeardEditing(false);
  }, [open, setHeardEditing]);

  if (!open) {
    return (
      <button
        type="button"
        data-part="heard-edit"
        aria-label={`${t("gap.heard.fix")}: ${text}`}
        style={TAP}
        onClick={() => setDraft(text)}
      >
        {children}
      </button>
    );
  }
  const send = () => {
    const sentence = draft.trim();
    if (sentence) resendHeard(sentence);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape closes the editor; the controls inside are real inputs
    <div
      data-part="heard-editor"
      style={EDITOR}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setDraft(null);
        }
      }}
    >
      {dark ? (
        <DarkComposer
          value={draft}
          onChange={setDraft}
          onSubmit={send}
          label={t("gap.heard.field")}
          sendLabel={t("gap.heard.resend")}
          inputRef={box}
        />
      ) : (
        <>
          <MTextArea
            ref={box}
            aria-label={t("gap.heard.field")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div style={ROW}>
            <MButton variant="primary" size="40" flex icon="send" onClick={send}>
              {t("gap.heard.resend")}
            </MButton>
          </div>
        </>
      )}
      <button type="button" style={CLOSE} onClick={() => setDraft(null)}>
        {t("gap.heard.close")}
      </button>
    </div>
  );
}
