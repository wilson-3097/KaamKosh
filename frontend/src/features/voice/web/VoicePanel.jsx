import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { DarkComposer } from "@/components/ts/w/dark/DarkComposer.jsx";
import { DARK_VARS, PanelHeader, PanelMark, PanelShell } from "@/components/ts/w/dark/Panel.jsx";
import { ContextChip } from "@/components/ts/w/dark/ReplyParts.jsx";
import HandsFreeToggle from "@/features/voice/HandsFreeToggle.jsx";
import { useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { closeSurface, surfaceKind } from "@/features/voice/surface.js";
import { isMac } from "@/features/voice/undoKey.ts";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { storedSpeechLang } from "@/speech/speechLang.js";
import { registerComposer } from "./composerFocus.js";
import HintsBox from "./HintsBox.jsx";
import { LangChip, LangPopover } from "./LangChip.jsx";
import { FieldKbd } from "./ListeningBlock.jsx";
import PanelBody from "./PanelBody.jsx";

// web-voice-states S1: the row of the mic button and the text box.
const MIC_ROW = { display: "flex", alignItems: "center", gap: "10px" };
// S5: the line that says why there is no mic button.
const MIC_OFF = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  color: "var(--on-shell-muted)",
};
// S1: the three keyboard hints.
const HINTS = {
  display: "flex",
  flexWrap: "nowrap",
  whiteSpace: "nowrap",
  gap: "8px",
  overflow: "hidden",
  fontSize: "11px",
  color: "var(--on-shell-muted)",
};
// L2 "mic hero" in shade S0 "Ask match": the card is the dark Ask card, emerald buttons, light grey text.
// The field tokens the listening block and the key caps read are re-pointed to it.
// It is sticky so the panel (and the job's context chip) stays in view while the page scrolls under it.
const ASK_MATCH = {
  position: "sticky",
  top: "16px",
  zIndex: 5,
  "--primary": "#1B6B4F",
  "--primary-hover": "#155A41",
  "--on-shell-muted": "#B4BBBA",
  "--shell-line": "#3A4040",
  "--field-ink": "#ffffff",
  "--field-chip": "#101212",
  "--field-rule": "#3A4040",
  "--ink": "#1B6B4F",
};
// The one line that tells the person a spoken edit goes to the job on the chip above.
const CONTEXT_NOTE = { marginTop: "-4px", fontSize: "12px", color: "var(--on-shell-muted)" };
const HERO = { display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" };
const ORB = {
  position: "relative",
  display: "grid",
  placeItems: "center",
  width: "84px",
  height: "84px",
  borderRadius: "999px",
  border: "0",
  background: "var(--primary)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  fontFamily: "inherit",
  cursor: "pointer",
};
const RING = {
  position: "absolute",
  inset: "-8px",
  borderRadius: "999px",
  border: "2px solid #5EBE97",
  opacity: 0.5,
  pointerEvents: "none",
};
const CAP = { fontSize: "13px", fontWeight: "600", color: "#ffffff" };
const HINT_ITEM = { display: "inline-flex", alignItems: "center", gap: "4px" };

// en-gap-web-lang-popover: the header when the language chip stands where "Silent here" was.
const TOP = { display: "flex", alignItems: "center", gap: "10px" };
const TOP_TITLE = {
  flex: "1",
  fontSize: "16px",
  fontWeight: "600",
  color: "#ffffff",
};

// The held block is plain white text: it sits on a black card on the field.
const HELD = {
  ...DARK_VARS,
  padding: "16px",
  borderRadius: "var(--r-card-inner)",
  background: "var(--shell)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
};

// Where a key already means something of its own.
const TEXT_FIELDS = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const SPACE_TAKEN =
  'button, a[href], summary, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="checkbox"], [role="radio"]';
const DIALOGS = '[role="dialog"], [role="alertdialog"]';

/** A kit input hands over an event or the text itself: either way, the text. */
const textFrom = (next) => (typeof next === "string" ? next : (next?.target?.value ?? ""));

/**
 * The voice on the web: an always-open dark card first in a page's side column (web-voice-states).
 * This file is the frame: header, context chip, mic row, text box, keyboard hints and shortcuts.
 * Listening, saving and the reply are PanelBody's. `context` is the strong part of the chip on a
 * job or customer page (see contextLabel in ../shared.js). `firstRun` asks for the first-run
 * examples even before the jobs list is known (an empty list asks for them on its own).
 */
export default function VoicePanel({
  screen = "jobs",
  jobId = null,
  context = null,
  firstRun = false,
}) {
  const voice = useVoice();
  const t = useT();
  const web = useIsWide();
  const input = useRef(null);
  const [text, setText] = useState("");
  const {
    attachDock,
    setContext,
    phase,
    micAvailable,
    micBlocked,
    startListening,
    submitText,
    speechLang,
    setSpeechLang,
    speechLangRows,
    speechLangVisible,
  } = voice;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [picked, setPicked] = useState(false);
  const chipAnchor = useRef(null);

  const id = jobId === null || jobId === undefined || jobId === "" ? null : Number(jobId);
  const job = Number.isFinite(id) ? id : null;
  useEffect(() => {
    setContext({ screen, jobId: job });
    // Leaving the page (or the job) clears it: nothing later is sent to a job that is no longer open.
    return () => setContext({ screen: "jobs", jobId: null });
  }, [setContext, screen, job]);

  // The provider ends the loop when no dock or panel is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  const kind = surfaceKind(voice);
  // What PanelBody draws: listening, thinking, or a reply. Null at rest and under the mic dialog.
  const body = voice.handsTurn
    ? null // the hands-free card draws this wake-word or tap turn
    : kind === "listening" || kind === "thinking" || kind === "held"
      ? kind
      : kind !== null && kind !== "permission"
        ? "reply"
        : null;
  const look = useReplyLook("web");
  // With a microphone the panel has no text box until the person asks to type ("/", Type, the mic dialog's
  // "Type instead"); without one the box is always there.
  const [typed, setTyped] = useState(false);
  const wantFocus = useRef(false);
  const focusComposer = useCallback(() => {
    if (input.current) input.current.focus();
    else {
      wantFocus.current = true;
      setTyped(true);
    }
  }, []);
  useEffect(() => {
    if (typed && wantFocus.current) {
      wantFocus.current = false;
      input.current?.focus();
    }
  }, [typed]);
  const { onAction: act, onRow, onChip } = useReplyActions(look, { focusComposer });
  // OK closes the reply: the keyboard goes back to the text box instead of the page body.
  const onAction = useCallback(
    (actionId) => {
      act(actionId);
      if (actionId === "ok") input.current?.focus();
    },
    [act],
  );
  const micUsable = micAvailable && !micBlocked;
  // The panel body grows out of the mic button: remember where the button was, open a circle there.
  const orb = useRef(null);
  const orbAt = useRef(null);
  const bodyBox = useRef(null);
  const hadBody = useRef(false);
  useEffect(() => {
    if (orb.current) orbAt.current = orb.current.getBoundingClientRect();
  });
  useLayoutEffect(() => {
    const opened = Boolean(body) && !hadBody.current;
    hadBody.current = Boolean(body);
    const box = bodyBox.current;
    if (!opened || !box?.animate) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const at = box.getBoundingClientRect();
    const from = orbAt.current;
    const x = from ? from.left + from.width / 2 - at.left : at.width / 2;
    const y = from ? from.top + from.height / 2 - at.top : 0;
    const open = `circle(${Math.hypot(at.width, at.height) + 40}px at ${x}px ${y}px)`;
    box.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: open }], {
      duration: 600,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
    });
  }, [body]);
  // While listening and while saving the panel shows only its header and that block.
  const quiet = body === "listening" || body === "thinking";

  // The language chip stands where "Silent here" was once a language was chosen on this device (or
  // a reply asks about it); Hindi, never chosen, keeps the hint and the account menu's picker.
  const chosen = speechLang !== "hi" || picked || storedSpeechLang() !== null;
  const showChip =
    speechLangVisible !== false && (chosen || pickerOpen || Boolean(look?.wrongLang));
  const langName = speechLangRows?.find((row) => row.code === speechLang)?.name ?? speechLang;
  const openPicker = useCallback(() => setPickerOpen(true), []);
  const closePicker = useCallback(() => setPickerOpen(false), []);

  useEffect(() => registerComposer(focusComposer), [focusComposer]);

  // The newest values, for the one key listener.
  const live = useRef({});
  live.current = { voice, look, body, micUsable, phase };

  useEffect(() => {
    if (!web) return;
    function onKeyDown(event) {
      const { voice: loop, body: now, micUsable: mic, phase: at } = live.current;
      if (event.defaultPrevented || event.isComposing) return;
      // A dialog is open (the mic explainer, a merge, a field editor): keys belong to it.
      if (document.querySelector(DIALOGS)) return;
      const target = event.target instanceof Element ? event.target : null;
      const typing = Boolean(target?.closest(TEXT_FIELDS));
      const key = event.key;

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (key === "Escape") {
        if (now === "reply" && !target?.closest('[role="menu"]')) {
          closeSurface(loop);
          // The keyboard was in the reply (or nowhere): it goes back to the text box.
          const here = document.activeElement;
          if (!here || here === document.body || here.closest?.("[data-panel-body]")) {
            input.current?.focus({ preventScroll: true });
          }
        }
        return;
      }
      if (key === "/") {
        if (typing || now === "listening" || now === "thinking") return;
        event.preventDefault();
        focusComposer();
        return;
      }
      if (key === " " || event.code === "Space") {
        if (event.repeat || event.shiftKey || !mic || typing || target?.closest(SPACE_TAKEN))
          return;
        event.preventDefault();
        if (now === "listening") loop.stopListening();
        else if (now !== "thinking" && at !== "permission") loop.startListening();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [web, focusComposer]);

  // A sentence the server did not take is back in the box with the keyboard on it; one that was taken
  // (Retry too) clears the box.
  const { draft } = voice;
  const lastDraft = useRef(null);
  useEffect(() => {
    if (draft) {
      setText(draft.text);
      focusComposer();
    } else if (lastDraft.current !== null) {
      const was = lastDraft.current;
      setText((now) => (now.trim() === was.trim() ? "" : now));
    }
    lastDraft.current = draft?.text ?? null;
  }, [draft, focusComposer]);

  // The sentence stays in the box until the request is accepted; only then is it cleared.
  function send() {
    const sentence = text.trim();
    if (!sentence || phase === "thinking") return;
    Promise.resolve(submitText(sentence)).then((outcome) => {
      if (outcome?.ok === false) return;
      setText((now) => (now.trim() === sentence ? "" : now));
    });
  }

  const placeholder =
    screen === "home" ? t("voice.panel.placeholder.home") : t("voice.panel.placeholder");

  return (
    <PanelShell
      ring={body === "listening"}
      label={t("voice.panel.aria")}
      style={ASK_MATCH}
      className="kk-dim-rest"
      data-listening={body === "listening" || body === "held" ? "true" : undefined}
    >
      {showChip ? (
        <div style={TOP}>
          <PanelMark />
          <span style={TOP_TITLE}>{t("voice.panel.title")}</span>
          <div ref={chipAnchor} style={{ position: "relative" }}>
            <LangChip
              name={langName}
              expanded={pickerOpen}
              onClick={() => setPickerOpen((open) => !open)}
            />
            <LangPopover
              open={pickerOpen}
              onClose={closePicker}
              anchorRef={chipAnchor}
              rows={speechLangRows ?? []}
              value={speechLang}
              onPick={(code) => {
                setPicked(true);
                setSpeechLang(code);
                closePicker();
              }}
            />
          </div>
        </div>
      ) : (
        <PanelHeader title={t("voice.panel.title")} />
      )}
      {context && !quiet ? (
        <>
          <ContextChip label={context} />
          <span style={CONTEXT_NOTE}>{t("voice.panel.jobOnly")}</span>
        </>
      ) : null}
      {body ? (
        // Listening is drawn on the field; the dark reply parts keep their own dark tokens.
        <div
          ref={bodyBox}
          data-active=""
          style={body === "listening" ? undefined : body === "held" ? HELD : DARK_VARS}
        >
          <PanelBody
            kind={body}
            look={look}
            onAction={onAction}
            onRow={onRow}
            onChip={onChip}
            onChangeLang={openPicker}
          />
        </div>
      ) : null}
      {quiet || !micUsable ? null : (
        <div style={HERO}>
          <button
            type="button"
            aria-label={t("voice.panel.speak")}
            ref={orb}
            onClick={startListening}
            style={ORB}
          >
            <span className="kk-ring" style={RING} aria-hidden="true" />
            <Icon name="mic" size={34} stroke="#ffffff" strokeWidth={2} />
          </button>
          <span style={CAP}>{t("voice.panel.speak")}</span>
        </div>
      )}
      {kind === null ? <HintsBox screen={screen} firstRun={firstRun} /> : null}
      {!quiet && !micUsable ? (
        <div style={MIC_OFF}>
          <Icon name="mic-off" size={16} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {t("voice.panel.noMic")}
        </div>
      ) : null}
      {quiet || (!micUsable && !voice.handsFree?.on) ? null : <HandsFreeToggle tone="dark" />}
      {quiet || (micUsable && !typed) ? null : (
        <div style={MIC_ROW}>
          <DarkComposer
            value={text}
            onChange={(next) => setText(textFrom(next))}
            onSubmit={send}
            placeholder={placeholder}
            label={t("voice.panel.sentence")}
            sendLabel={t("voice.panel.send")}
            inputRef={input}
            busy={phase === "thinking"}
          />
        </div>
      )}
      {!quiet && micUsable ? (
        <div style={HINTS}>
          {typed ? null : (
            <button
              type="button"
              onClick={focusComposer}
              style={{
                ...HINT_ITEM,
                background: "none",
                border: 0,
                padding: 0,
                cursor: "pointer",
                font: "inherit",
                color: "inherit",
              }}
            >
              <FieldKbd>{t("voice.kbd.slash")}</FieldKbd>
              {t("voice.kbd.type")}
            </button>
          )}
          <span style={HINT_ITEM}>
            <FieldKbd>{t("voice.kbd.space")}</FieldKbd>
            {t("voice.kbd.speakStop")}
          </span>
          <span style={HINT_ITEM} title={t("voice.kbd.undoTip")}>
            <FieldKbd>{isMac() ? t("voice.kbd.undoMac") : t("voice.kbd.undo")}</FieldKbd>
            {t("voice.kbd.undoWord")}
          </span>
        </div>
      ) : null}
    </PanelShell>
  );
}
