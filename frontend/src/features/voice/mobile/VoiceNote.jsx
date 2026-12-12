import { useEffect, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { useReplyLook } from "@/features/voice/shared.js";
import { surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { cardDrawsTurn } from "./missLook.ts";

const UNDO_MS = 30000; // a save can be taken back this long, though its screen has closed

/**
 * The only thing the phone leaves on the page after a turn: a slim pill with Undo for 30 s after a save, drawn by
 * VoiceDock above its mic row. Everything else (the read-back, a question, a refusal, an answer) lives on the dark
 * voice screen (VoiceOverlay), which closes by itself once the turn is done.
 */
export default function VoiceNote() {
  const t = useT();
  const voice = useVoice();
  const look = useReplyLook("phone");
  const [toast, setToast] = useState(null);
  const saved = surfaceKind(voice) === "saved" && look?.actions?.some((a) => a.id === "undo");
  const title = look?.title;
  // A new save starts the clock; the next turn (the mic opens, a sentence goes) or the 30 s ends it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: one toast per response, not per re-render of its look
  useEffect(() => {
    if (saved) setToast({ title });
  }, [saved, voice.response]);
  const busy = voice.phase === "listening" || voice.phase === "thinking" || voice.phase === "held";
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), UNDO_MS);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (busy) setToast(null);
  }, [busy]);
  // The hands-free card draws this wake-word turn.
  if (!toast || busy || cardDrawsTurn(voice)) return null;
  return (
    <div data-voice-note="saved" className="kkp-toast kk-fade-in">
      <Icon name="check" size={16} stroke="currentColor" strokeWidth={2} />
      <span role="status">{toast.title}</span>
      <button
        type="button"
        data-action="undo"
        onClick={() => {
          setToast(null);
          voice.undo();
        }}
      >
        {t("action.undo")}
      </button>
    </div>
  );
}
