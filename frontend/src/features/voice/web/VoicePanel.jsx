import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { MicButton52 } from "@/components/ts/w/dark/DarkButton.jsx";
import { DarkComposer } from "@/components/ts/w/dark/DarkComposer.jsx";
import { PanelHeader, PanelShell } from "@/components/ts/w/dark/Panel.jsx";
import { ContextChip, Kbd } from "@/components/ts/w/dark/ReplyParts.jsx";
import { useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { closeSurface, surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { registerComposer } from "./composerFocus.js";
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
  flexWrap: "wrap",
  gap: "12px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const HINT_ITEM = { display: "inline-flex", alignItems: "center", gap: "6px" };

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
 * job or customer page (see contextLabel in ../shared.js).
 */
export default function VoicePanel({ screen = "jobs", jobId = null, context = null }) {
  const voice = useVoice();
  const t = useT();
  const web = useIsWide();
  const input = useRef(null);
  const [text, setText] = useState("");
  const { attachDock, setContext, phase, micAvailable, micBlocked, startListening, submitText } =
    voice;

  const id = jobId === null || jobId === undefined || jobId === "" ? null : Number(jobId);
  const job = Number.isFinite(id) ? id : null;
  useEffect(() => {
    setContext({ screen, jobId: job });
  }, [setContext, screen, job]);

  // The provider ends the loop when no dock or panel is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  const kind = surfaceKind(voice);
  // What PanelBody draws: listening, thinking, or a reply. Null at rest and under the mic dialog.
  const body =
    kind === "listening" || kind === "thinking"
      ? kind
      : kind !== null && kind !== "permission"
        ? "reply"
        : null;
  const look = useReplyLook("web");
  const focusComposer = useCallback(() => input.current?.focus(), []);
  const { onAction: act, onRow } = useReplyActions(look, { focusComposer });
  // OK closes the reply: the keyboard goes back to the text box instead of the page body.
  const onAction = useCallback(
    (actionId) => {
      act(actionId);
      if (actionId === "ok") focusComposer();
    },
    [act, focusComposer],
  );
  const micUsable = micAvailable && !micBlocked;
  // While listening and while saving the panel shows only its header and that block.
  const quiet = body === "listening" || body === "thinking";

  useEffect(() => registerComposer(focusComposer), [focusComposer]);

  // The newest values, for the one key listener.
  const live = useRef({});
  live.current = { voice, look, body, micUsable, phase };

  useEffect(() => {
    if (!web) return;
    function onKeyDown(event) {
      const { voice: loop, look: shown, body: now, micUsable: mic, phase: at } = live.current;
      if (event.defaultPrevented || event.isComposing) return;
      // A dialog is open (the mic explainer, a merge, a field editor): keys belong to it.
      if (document.querySelector(DIALOGS)) return;
      const target = event.target instanceof Element ? event.target : null;
      const typing = Boolean(target?.closest(TEXT_FIELDS));
      const key = event.key;

      // Ctrl+Z, Cmd+Z: undo the save on show. In a text field it is the browser's own undo.
      if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "z") {
        if (event.shiftKey || event.altKey || typing) return;
        if (now !== "reply" || !shown?.actions.some((action) => action.id === "undo")) return;
        event.preventDefault();
        loop.undo();
        return;
      }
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
        input.current?.focus();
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
  }, [web]);

  function send() {
    const sentence = text.trim();
    if (!sentence || phase === "thinking") return;
    setText("");
    submitText(sentence);
  }

  const placeholder =
    screen === "home" ? t("voice.panel.placeholder.home") : t("voice.panel.placeholder");

  return (
    <PanelShell ring={body === "listening"} label={t("voice.panel.aria")}>
      <PanelHeader
        title={t("voice.panel.title")}
        hintTitle={t("voice.panel.silentTitle")}
        hint={t("voice.panel.silent")}
      />
      {context && !quiet ? <ContextChip label={context} note={t("voice.panel.noName")} /> : null}
      {body ? <PanelBody kind={body} look={look} onAction={onAction} onRow={onRow} /> : null}
      {!quiet && !micUsable ? (
        <div style={MIC_OFF}>
          <Icon name="mic-off" size={16} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {t("voice.panel.noMic")}
        </div>
      ) : null}
      {quiet ? null : (
        <div style={MIC_ROW}>
          {micUsable ? (
            <MicButton52 label={t("voice.panel.speak")} onClick={startListening} />
          ) : null}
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
          <span style={HINT_ITEM}>
            <Kbd>{t("voice.kbd.space")}</Kbd>
            {t("voice.kbd.speakStop")}
          </span>
          <span style={HINT_ITEM}>
            <Kbd>{t("voice.kbd.slash")}</Kbd>
            {t("voice.kbd.type")}
          </span>
          <span style={HINT_ITEM}>
            <Kbd>{t("voice.kbd.undo")}</Kbd>
            {t("voice.kbd.undoWord")}
          </span>
        </div>
      ) : null}
    </PanelShell>
  );
}
