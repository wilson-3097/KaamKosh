import { useEffect, useRef, useState } from "react";
import { MBottomSheet, useColumnHost } from "@/components/ts/m/MSheet.jsx";
import { TITLE_ID, useIsTeam, useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { closeSurface, phoneSurface, surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { LangPickerBody } from "./LangPicker.jsx";
import PermissionSheet from "./PermissionSheet.jsx";
import ReplySheet from "./ReplySheet.jsx";
import { sheetGap } from "./replyParts.jsx";
import VoiceFlow from "./VoiceFlow.tsx";
import "./VoiceFlow.css";

const SAVED_TICK_MS = 800; // the tick stays this long before the page shows again

/**
 * The voice loop of the phone, rendered by MobileShell inside the phone column. Listening, understanding, the
 * read-back and the save are ONE full-screen dark view (VoiceFlow) that grows from the mic. The mic explainer, a
 * question and an answer are a bottom sheet; a short reply is VoiceNote's, above the mic row, and comes here only as
 * the full view that Details asks for (see phoneSurface). A scrim tap closes a reply and does nothing while the mic is
 * being asked for.
 */
export default function VoiceOverlay() {
  const voice = useVoice();
  const sessionTeam = useIsTeam();
  const look = useReplyLook("phone");
  const { onAction, onRow, onChip } = useReplyActions(look);
  const [picking, setPicking] = useState(false);
  const column = useColumnHost();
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
  // The hands-free card draws this wake-word turn.
  if (voice.handsTurn) return null;
  if (kind === "listening" || kind === "thinking" || kind === "held") {
    return <VoiceFlow kind={kind} />;
  }
  if (kind === "saved" && phoneSurface(voice) === "note" && (arriving || ticking)) {
    return <VoiceFlow kind="saved" />;
  }
  const inLoop = kind === "permission";
  if (phoneSurface(voice) !== "sheet" || (!inLoop && look === null)) return null;

  const team = voice._team ?? sessionTeam;
  const fixed = kind === "permission";
  // The wrong-language card opens the picker inside the same sheet; Done brings the card back.
  const pickerOpen = picking && look?.wrongLang;

  let inside;
  if (kind === "permission") {
    inside = <PermissionSheet onAllow={voice.allowMic} onType={voice.typeInstead} />;
  } else if (pickerOpen) {
    inside = (
      <LangPickerBody
        rows={voice.speechLangRows}
        current={voice.speechLang}
        onChoose={voice.setSpeechLang}
        onDone={() => setPicking(false)}
      />
    );
  } else {
    inside = (
      <ReplySheet
        look={look}
        team={team}
        speaking={voice.speaking === true}
        onStopSpeaking={voice.stopSpeaking}
        onAction={onAction}
        onRow={onRow}
        onChip={onChip}
        onPickLang={() => setPicking(true)}
      />
    );
  }

  return (
    <MBottomSheet
      open
      onClose={() => closeSurface(voice)}
      scrimTap={fixed ? "none" : "close"}
      gap={pickerOpen ? "14px" : sheetGap(look, team)}
      labelledBy={pickerOpen ? "speech-lang-title" : TITLE_ID}
      fallbackFocus={() =>
        (column ?? document).querySelector(
          "button[data-dock-primary], textarea[data-dock-primary], [data-dock-primary] button",
        )
      }
    >
      {inside}
    </MBottomSheet>
  );
}
