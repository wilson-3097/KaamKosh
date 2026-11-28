import { useEffect, useRef, useState } from "react";
import { BottomBar, TextBar, useWide } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { ReplySurface, surfaceKind } from "./ReplySurface.jsx";
import { useVoice } from "./VoiceProvider.jsx";

/**
 * The whole speaking and typing control, with its reply surface.
 * Phone: the pinned bottom bar (the Type and Speak pills, or the text box) and the bottom sheets;
 * pass it as AppShell's `footer`. Web: a block holding the 96px text row, with the pop-up card
 * anchored over it; place it at the bottom of the 480px list column.
 * `screen` is "jobs" or "job"; `jobId` is the open job, so a sentence lands on it.
 */
export default function VoiceDock({ screen = "jobs", jobId = null }) {
  const voice = useVoice();
  const wide = useWide();
  const t = useT();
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
  useEffect(() => {
    setContext({ screen, jobId: Number.isFinite(id) ? id : null });
  }, [setContext, screen, id]);

  // The provider ends the loop when no dock is left on screen.
  useEffect(() => attachDock?.(), [attachDock]);

  // Web: the text row gives way to the pop-up; when it comes back the keyboard returns to it.
  const open = surfaceKind(voice) !== null;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) wasOpen.current = true;
  }, [open]);

  const canSpeak = micAvailable && !micBlocked;
  const busy = phase === "thinking";
  const note = micBlocked ? t("reply.noMic") : undefined;

  function send(sentence) {
    setText("");
    submitText(sentence);
  }

  if (wide) {
    return (
      <div className="relative flex-none">
        {open ? (
          <div aria-hidden="true" className="h-[96px] flex-none" />
        ) : (
          <TextBar
            value={text}
            onChange={setText}
            onSubmit={send}
            busy={busy}
            note={note}
            autoFocus={wasOpen.current}
            withSpeak={canSpeak}
            onSpeak={startListening}
          />
        )}
        <ReplySurface />
      </div>
    );
  }

  // The text box took the place of both pills because the user tapped Type: leaving it empty
  // brings the pills back.
  function leave(event) {
    if (!canSpeak || text.trim()) return;
    if (event.currentTarget.contains(event.relatedTarget)) return;
    closeTyping();
  }

  return (
    <>
      {inputMode === "text" ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: it only watches focus leave the text box
        <div onBlur={leave}>
          <TextBar
            value={text}
            onChange={setText}
            onSubmit={send}
            busy={busy}
            note={note}
            autoFocus={canSpeak}
          />
        </div>
      ) : (
        <BottomBar onType={openTyping} onSpeak={startListening} />
      )}
      <ReplySurface />
    </>
  );
}
