import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { TITLE_ID, useReplyLook } from "@/features/voice/shared.js";
import { closeSurface, phoneSurface, surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { cardDrawsTurn, isMissLook } from "./missLook.ts";
import PermissionSheet from "./PermissionSheet.tsx";
import PhoneFlow from "./PhoneFlow.tsx";
import "./PhoneFlow.css";

const SAVED_TICK_MS = 800; // the tick stays this long before the page shows again

/**
 * The voice loop of the phone, rendered by MobileShell inside the phone column. Listening, understanding, the
 * read-back and the save are ONE full-screen dark view (VoiceFlow) that grows from the mic. Questions, answers and the full
 * view that Details asks for are the same dark screen. The mic explainer is its own dark screen; a short reply is
 * VoiceNote's, above the mic row (see phoneSurface). A scrim tap closes a reply and does nothing while the mic is
 * being asked for.
 */
export default function VoiceOverlay() {
  const voice = useVoice();
  const look = useReplyLook("phone");
  const column = useColumnHost();
  // Tells the hands-free card that every voice turn is this overlay's (see HandsFreeModal).
  useEffect(() => {
    document.documentElement.dataset.kkPhoneVoice = "1";
    return () => {
      delete document.documentElement.dataset.kkPhoneVoice;
    };
  }, []);
  const kind = surfaceKind(voice);
  // A save that just came out of the flow shows its tick for a moment, then the note takes over.
  const before = useRef(null);
  const [ticking, setTicking] = useState(false);
  const arriving = kind === "saved" && (before.current === "thinking" || before.current === "held");
  useEffect(() => {
    const was = before.current;
    before.current = kind;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (kind === "saved" && (was === "thinking" || was === "held") && !reduced) {
      setTicking(true);
      const id = setTimeout(() => setTicking(false), SAVED_TICK_MS);
      return () => clearTimeout(id);
    }
    setTicking(false);
  }, [kind]);
  // Which state of the one voice screen the loop is in, or null: then only a sheet (or nothing) is up.
  const cardTurn = cardDrawsTurn(voice);
  let flow = null;
  // Wake-word and tap turns are both this screen's; the hands-free card draws only where this overlay is not mounted.
  if (cardTurn) flow = null;
  else if (kind === "listening" || kind === "thinking" || kind === "held") flow = kind;
  else if (kind === "saved" && phoneSurface(voice) === "note" && (arriving || ticking))
    flow = "saved";
  else if (kind === "message" && isMissLook(look)) flow = "miss";
  // Anything else unclear ("who is this job for?") stays on the dark screen with its words; the mic reopens under it.
  else if (kind === "message" && !voice.detailOpen) flow = "reply";
  // An Ask or insight answer (a message to the page, with its report) is an answer too, never the small note.
  else if (kind === "message" && (look?.insight || voice.response?.insight)) flow = "answer";
  // A question (tap or hands-free turn) is drawn on the same dark screen (the mic reopens under it).
  else if (kind === "question") flow = "reply";
  // An answer, and the full view that Details asks for, are the same dark screen: its body scrolls.
  else if (phoneSurface(voice) === "sheet" && kind !== "permission" && kind !== null)
    flow = "answer";
  // The wake phrase was heard and the prompt is being said: the mic opens a moment later.
  else if (kind === null && voice.handsTurn) flow = "listening";
  const screen = <PhoneFlow kind={flow} />;
  if (cardTurn || flow !== null) return screen;
  // Only the mic explainer is left: the same dark screen, on its own: it comes before the first recording.
  if (kind !== "permission") return screen;
  return (
    <>
      {screen}
      <Modal
        open
        host={column}
        onClose={() => closeSurface(voice)}
        labelledBy={TITLE_ID}
        scrim={{ display: "none" }}
        scrimTap="none"
        fallbackFocus={() =>
          (column ?? document).querySelector(
            "button[data-dock-primary], textarea[data-dock-primary], [data-dock-primary] button",
          )
        }
      >
        <PermissionSheet
          onAllow={voice.allowMic}
          onClose={() => closeSurface(voice)}
          onType={voice.canTypeInstead?.() ? voice.typeInstead : undefined}
          waiting={Boolean(voice.micWaiting)}
        />
      </Modal>
    </>
  );
}
