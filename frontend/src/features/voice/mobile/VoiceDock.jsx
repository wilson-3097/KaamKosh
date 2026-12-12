import { QueryClientContext } from "@tanstack/react-query";
import { useContext, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MTextArea } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { useKeyboardInset } from "@/components/ts/useKeyboardInset.js";
import { KEYS } from "@/data/keys.js";
import { useVoiceHints } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import VoiceNote from "./VoiceNote.jsx";

// The pinned footer of the resting dock (raju-jobs, imran-jobs and every phone page with a mic).
const FOOTER = {
  flex: "none",
  borderTop: "1px solid var(--line)",
  padding: "6px 16px 8px",
  background: "var(--surface)",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
// type-mode and no-mic: the text box needs a little more room above it.
const FOOTER_TYPE = { ...FOOTER, padding: "10px 16px 12px", gap: "10px" };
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
// en-gap-hints: the example sentences sit above the bottom bar.
const HINTS_WRAP = {
  flex: "none",
  borderTop: "1px solid var(--line)",
  padding: "10px 16px 10px",
  background: "var(--surface)",
};
const HINTS_BOX = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "10px 12px",
  borderRadius: "12px",
  background: "var(--primary-mist)",
};
const HINTS_TITLE = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" };
const HINTS_LIST = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
const HINT_ITEM = { display: "flex", gap: "8px", fontSize: "15px", lineHeight: "1.4" };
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
const MAX_HINTS = 3;

/** A kit input hands over an event or the text itself: either way, the text. */
const textFrom = (next) => (typeof next === "string" ? next : (next?.target?.value ?? ""));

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
                <span>{`${hint.label ? `${hint.label} · ` : ""}“${hint.say}”`}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The server's example sentences above the bar; nothing when there are none. */
function Hints({ hintScreen, onSay }) {
  const { hints } = useVoiceHints(hintScreen);
  const shown = hints.slice(0, MAX_HINTS);
  return shown.length === 0 ? null : <HintsStrip hints={shown} onSay={onSay} />;
}

/** The text box in place of the dock (type-mode), and the only control where no mic works (no-mic). */
function TypeDock({ screen, job, text, setText, noMic, busy, draft, onSend, onSpeak, onLeave }) {
  const t = useT();
  const box = useRef(null);
  const inset = useKeyboardInset();

  // The person tapped Type: the keyboard opens at once. With no mic the box is simply there.
  useEffect(() => {
    if (!noMic) box.current?.focus();
  }, [noMic]);

  // A sentence the server did not take comes back (VoiceDock put it in the box): the keyboard goes to it.
  const draftSeq = draft?.seq;
  useEffect(() => {
    if (draftSeq !== undefined) box.current?.focus();
  }, [draftSeq]);

  // The sentence stays in the box until the request is accepted; only then is it cleared.
  function send() {
    const sentence = text.trim();
    if (!sentence) {
      box.current?.focus();
      return;
    }
    if (busy) return;
    Promise.resolve(onSend(sentence)).then((outcome) => {
      if (outcome?.ok === false) return;
      setText((now) => (now.trim() === sentence ? "" : now));
    });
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
 * The pinned footer of a phone page that takes sentences, drawn above the bottom bar (whose mic starts the turn): the
 * read-back or short reply (VoiceNote), the example sentences, or the text box when the voice screen's keyboard button
 * (or a missing mic) asked for it. Pass it as MobileShell's `footer`. `screen` and `jobId` tell the voice loop what a
 * sentence is about. `hints` names the screen whose example sentences show ("first_run" for an empty jobs list, or a
 * voice context screen); left out, they show on an empty Jobs list only. The old `hint` line is no longer drawn here:
 * the voice screen shows it as its own caption.
 */
export default function VoiceDock({ screen = "jobs", jobId = null, hint: _hint, hints }) {
  const voice = useVoice();
  const client = useContext(QueryClientContext);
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
    draft,
  } = voice;

  const id = jobId === null || jobId === undefined || jobId === "" ? null : Number(jobId);
  const job = Number.isFinite(id) ? id : null;
  useEffect(() => {
    setContext({ screen, jobId: job });
    // Leaving the page (or the job) clears it: nothing later is sent to a job that is no longer open.
    return () => setContext({ screen: "jobs", jobId: null });
  }, [setContext, screen, job]);

  // The provider ends the loop when no dock is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  // A typed sentence the server did not take is back in the box; once one is taken (Retry too) the box is cleared.
  const lastDraft = useRef(null);
  useEffect(() => {
    if (draft) {
      setText(draft.text);
      openTyping?.();
    } else if (lastDraft.current !== null) {
      const was = lastDraft.current;
      setText((now) => (now.trim() === was.trim() ? "" : now));
    }
    lastDraft.current = draft?.text ?? null;
  }, [draft, openTyping]);

  if (inputMode !== "text") {
    // Nothing in the jobs list yet: the shop's first-run examples.
    const jobsList = client?.getQueryData(KEYS.jobs);
    const empty = jobsList?.jobs?.length === 0 && (jobsList.counts?.all ?? 0) === 0;
    const hintScreen =
      hints ??
      (voice._hints !== undefined || (empty && (screen === "jobs" || screen === "home"))
        ? "first_run"
        : null);
    return (
      <>
        <VoiceNote />
        <div
          data-dock="voice"
          data-screen={screen}
          data-job={job ?? ""}
          style={{ display: "contents" }}
        >
          {hintScreen ? <Hints hintScreen={hintScreen} onSay={submitText} /> : null}
        </div>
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

  // Once the sentence is taken the box has done its job: the resting dock comes back (while it is not, the text stays).
  function sendTyped(sentence) {
    return Promise.resolve(submitText(sentence)).then((outcome) => {
      if (outcome?.ok !== false && !noMic) closeTyping();
      return outcome;
    });
  }

  function speak() {
    closeTyping();
    startListening();
  }

  // VoiceNote is the first child here as in the resting dock: a tap on it that takes focus from the empty box
  // swaps the docks under it (leave), and must not replace the button the finger is on.
  return (
    <>
      <VoiceNote />
      <TypeDock
        screen={screen}
        job={job}
        text={text}
        setText={setText}
        noMic={noMic}
        busy={phase === "thinking"}
        draft={draft}
        onSend={sendTyped}
        onSpeak={speak}
        onLeave={leave}
      />
    </>
  );
}
