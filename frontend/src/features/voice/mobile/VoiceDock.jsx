import { QueryClientContext } from "@tanstack/react-query";
import { useContext, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MTextArea } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { KEYS } from "@/data/keys.js";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import { useVoiceHints } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { LangChip, LangPickerBody } from "./LangPicker.jsx";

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
// en-gap-hints: the example sentences sit above the dock, which then has no rule of its own.
const { borderTop: _rule, ...FOOTER_UNDER_HINTS } = FOOTER;
const HINTS_WRAP = {
  flex: "none",
  borderTop: "1px solid var(--line)",
  padding: "14px 20px 0",
  background: "var(--surface)",
};
const HINTS_BOX = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  padding: "14px 16px",
  borderRadius: "12px",
  background: "var(--primary-mist)",
};
const HINTS_TITLE = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const HINTS_LIST = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};
const HINT_ITEM = { display: "flex", gap: "10px", fontSize: "16px", lineHeight: "1.45" };
const HINT_BUTTON = {
  flex: "1",
  display: "flex",
  gap: "10px",
  padding: "0",
  border: "0",
  background: "none",
  color: "inherit",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
};
// The language chip sits in the third cell of the dock's grid, level with the mic's circle.
const CHIP_CELL = { justifySelf: "end", paddingTop: "8px" };
const MAX_HINTS = 3;

/** A kit input hands over an event or the text itself: either way, the text. */
const textFrom = (next) => (typeof next === "string" ? next : (next?.target?.value ?? ""));

/** Hint, Type and Speak (raju-jobs). */
function RestingDock({ screen, job, hint, onType, onSpeak, lang, underHints = false }) {
  const t = useT();
  return (
    <div
      className="kk-safe-bottom"
      data-dock="voice"
      data-screen={screen}
      data-job={job ?? ""}
      style={{ ...(underHints ? FOOTER_UNDER_HINTS : FOOTER), "--pb": "20px" }}
    >
      <div style={HINT}>{hint ?? t("voice.hint.jobs")}</div>
      <HandsFreeToggle />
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
        {lang ? (
          <div style={CHIP_CELL}>
            <LangChip
              name={lang.name}
              label={t("gap.vm.langAria", { name: lang.name })}
              onClick={lang.onOpen}
            />
          </div>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

/** The example sentences above the dock ("Try saying"): a tap sends one as a typed sentence. */
function HintsStrip({ hints, onSay }) {
  const t = useT();
  return (
    <div data-part="hints" style={HINTS_WRAP}>
      <div style={HINTS_BOX}>
        <span style={HINTS_TITLE}>{t("gap.hints.try")}</span>
        <ul style={HINTS_LIST}>
          {hints.map((hint) => (
            <li key={hint.key} style={HINT_ITEM}>
              <button type="button" style={HINT_BUTTON} onClick={() => onSay(hint.send)}>
                <Icon name="mic" size={16} stroke="var(--primary-text)" strokeWidth={1.75} />
                <span>{`“${hint.say}”`}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The resting dock with the server's example sentences above it; plain when there are none. */
function HintedDock({ hintScreen, onSay, ...dock }) {
  const { hints } = useVoiceHints(hintScreen);
  const shown = hints.slice(0, MAX_HINTS);
  if (shown.length === 0) return <RestingDock {...dock} />;
  return (
    <>
      <HintsStrip hints={shown} onSay={onSay} />
      <RestingDock {...dock} underHints />
    </>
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
 * voice loop what a sentence is about; `hint` is the line above the buttons. `hints` names the
 * screen whose example sentences go above the dock ("first_run" for an empty jobs list, or a voice
 * context screen); left out, they show on an empty Jobs list only.
 * The bottom sheets of the loop are VoiceOverlay's, except the "I speak in" picker, which opens here.
 */
export default function VoiceDock({ screen = "jobs", jobId = null, hint, hints }) {
  const voice = useVoice();
  const client = useContext(QueryClientContext);
  const [text, setText] = useState("");
  const [picking, setPicking] = useState(false);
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
    speechLangRows,
    speechLang,
    setSpeechLang,
    speechLangVisible,
  } = voice;

  const id = jobId === null || jobId === undefined || jobId === "" ? null : Number(jobId);
  const job = Number.isFinite(id) ? id : null;
  useEffect(() => {
    setContext({ screen, jobId: job });
  }, [setContext, screen, job]);

  // The provider ends the loop when no dock is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  if (inputMode !== "text") {
    // Nothing in the jobs list yet: the shop's first-run examples.
    const jobsList = client?.getQueryData(KEYS.jobs);
    const empty = jobsList?.jobs?.length === 0 && (jobsList.counts?.all ?? 0) === 0;
    const hintScreen =
      hints ??
      (voice._hints !== undefined || (empty && (screen === "jobs" || screen === "home"))
        ? "first_run"
        : null);
    const named = speechLangRows?.find((row) => row.code === speechLang)?.name;
    const lang =
      speechLangVisible !== false && named ? { name: named, onOpen: () => setPicking(true) } : null;
    const dock = {
      screen,
      job,
      hint,
      onType: openTyping,
      onSpeak: startListening,
      lang,
    };
    return (
      <>
        {hintScreen ? (
          <HintedDock hintScreen={hintScreen} onSay={submitText} {...dock} />
        ) : (
          <RestingDock {...dock} />
        )}
        {picking ? (
          <MBottomSheet
            open
            onClose={() => setPicking(false)}
            gap="14px"
            labelledBy="speech-lang-title"
          >
            <LangPickerBody
              rows={speechLangRows}
              current={speechLang}
              onChoose={setSpeechLang}
              onDone={() => setPicking(false)}
            />
          </MBottomSheet>
        ) : null}
      </>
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
