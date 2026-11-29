import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MTextArea } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

// The pinned footer of the resting dock (raju-jobs, imran-jobs and every phone page with a mic).
const FOOTER = {
  flex: "none",
  borderTop: "1px solid var(--line)",
  padding: "12px 20px 20px",
  background: "var(--surface)",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};
// type-mode and no-mic draw the same footer with 14px on top. Kept apart on purpose.
const FOOTER_TYPE = { ...FOOTER, padding: "14px 20px 20px" };
const HINT = { fontSize: "16px", color: "var(--ink-muted)", textAlign: "center" };
const GRID = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 88px minmax(0, 1fr)",
  alignItems: "start",
  gap: "12px",
};
const SPEAK = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "6px",
  textDecoration: "none",
  color: "var(--ink)",
  background: "none",
  border: "0",
  padding: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
// The Type button is the Speak button's string with `justify-self: start` in front (raju-jobs).
const TYPE = { justifySelf: "start", ...SPEAK };
const TYPE_CIRCLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  borderRadius: "999px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
};
const TYPE_LABEL = { fontSize: "16px", fontWeight: "500" };
const SPEAK_CIRCLE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "88px",
  height: "88px",
  borderRadius: "999px",
  background: "var(--primary)",
  boxShadow: "var(--shadow-primary)",
};
const SPEAK_LABEL = { fontSize: "16px", fontWeight: "600" };
const NOTICE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--ink-muted)",
  fontSize: "16px",
};
// The text box's own label: gap 6px (the kit's field label has 8px and is another part).
const LABEL = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};
const ROW = { display: "flex", gap: "10px" };

/** A kit input hands over an event or the text itself: either way, the text. */
const textFrom = (next) => (typeof next === "string" ? next : (next?.target?.value ?? ""));

/** Hint, Type and Speak (raju-jobs). */
function RestingDock({ screen, job, hint, onType, onSpeak }) {
  const t = useT();
  return (
    <div
      className="kk-safe-bottom"
      data-dock="voice"
      data-screen={screen}
      data-job={job ?? ""}
      style={{ ...FOOTER, "--pb": "20px" }}
    >
      <div style={HINT}>{hint ?? t("voice.hint.jobs")}</div>
      <div style={GRID}>
        <button type="button" className="kk-btn-reset" style={TYPE} onClick={onType}>
          <span className="kk-hover-surface" style={TYPE_CIRCLE}>
            <Icon name="keyboard" size={24} stroke="var(--ink)" strokeWidth={1.75} />
          </span>
          <span style={TYPE_LABEL}>{t("voice.dock.type")}</span>
        </button>
        <button
          type="button"
          className="kk-btn-reset"
          style={SPEAK}
          data-dock-primary=""
          onClick={onSpeak}
        >
          <span className="kk-hover-primary" style={SPEAK_CIRCLE}>
            <Icon name="mic" size={36} stroke="#ffffff" strokeWidth={2} />
          </span>
          <span style={SPEAK_LABEL}>{t("voice.dock.speak")}</span>
        </button>
        <span />
      </div>
    </div>
  );
}

/** The text box in place of the dock (type-mode), and the only control where no mic works (no-mic). */
function TypeDock({ screen, job, text, setText, noMic, busy, onSend, onSpeak, onLeave }) {
  const t = useT();
  const box = useRef(null);
  const inset = useKeyboardInset();

  // The person tapped Type: the keyboard opens at once. With no mic the box is simply there.
  useEffect(() => {
    if (!noMic) box.current?.focus();
  }, [noMic]);

  function send() {
    const sentence = text.trim();
    if (!sentence) {
      box.current?.focus();
      return;
    }
    if (busy) return;
    setText("");
    onSend(sentence);
  }

  // Enter sends, Shift+Enter is a new line, and Enter while a Hindi keyboard is still composing a
  // word belongs to the keyboard.
  function onKeyDown(event) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent?.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only watches focus leave the text box
    <div
      className="kk-safe-bottom"
      data-dock="type"
      data-screen={screen}
      data-job={job ?? ""}
      // The padding grows by what the on-screen keyboard covers, so the box stays above it.
      style={{ ...FOOTER_TYPE, "--pb": `${20 + inset}px` }}
      onBlur={onLeave}
    >
      {noMic ? (
        <div style={NOTICE}>
          <Icon name="mic-off" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
          {t("voice.type.noMic")}
        </div>
      ) : null}
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the control is MTextArea, a <textarea> */}
      <label style={LABEL}>
        {t("voice.type.label")}
        <MTextArea
          ref={box}
          data-dock-primary=""
          value={text}
          onChange={(next) => setText(textFrom(next))}
          onKeyDown={onKeyDown}
          placeholder={t("voice.type.placeholder")}
          enterKeyHint="send"
        />
      </label>
      <div style={ROW}>
        {noMic ? null : (
          <MIconButton
            variant="square56"
            icon="mic"
            label={t("voice.type.speakInstead")}
            onClick={onSpeak}
          />
        )}
        <MButton variant="primary" size="56" flex icon="send" busy={busy} onClick={send}>
          {t("voice.type.send")}
        </MButton>
      </div>
    </div>
  );
}

/**
 * The pinned footer of a phone page that takes sentences: Type and Speak, or the text box
 * (raju-jobs, type-mode, no-mic). Pass it as MobileShell's `footer`. `screen` and `jobId` tell the
 * voice loop what a sentence is about; `hint` is the line above the buttons.
 * The bottom sheets of the loop are VoiceOverlay's, not this file's.
 */
export default function VoiceDock({ screen = "jobs", jobId = null, hint }) {
  const voice = useVoice();
  const [text, setText] = useState("");
  const {
    attachDock,
    setContext,
    phase,
    inputMode,
    micAvailable,
    micBlocked,
    startListening,
    openTyping,
    closeTyping,
    submitText,
  } = voice;

  const id = jobId === null || jobId === undefined || jobId === "" ? null : Number(jobId);
  const job = Number.isFinite(id) ? id : null;
  useEffect(() => {
    setContext({ screen, jobId: job });
  }, [setContext, screen, job]);

  // The provider ends the loop when no dock is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  if (inputMode !== "text") {
    return (
      <RestingDock
        screen={screen}
        job={job}
        hint={hint}
        onType={openTyping}
        onSpeak={startListening}
      />
    );
  }

  const noMic = !micAvailable || micBlocked;

  // The box took the dock's place because the person tapped Type: leaving it empty brings the
  // dock back. Where no mic works there is no dock to go back to.
  function leave(event) {
    if (noMic || text.trim()) return;
    if (event.currentTarget.contains(event.relatedTarget)) return;
    closeTyping();
  }

  function speak() {
    closeTyping();
    startListening();
  }

  return (
    <TypeDock
      screen={screen}
      job={job}
      text={text}
      setText={setText}
      noMic={noMic}
      busy={phase === "thinking"}
      onSend={submitText}
      onSpeak={speak}
      onLeave={leave}
    />
  );
}
