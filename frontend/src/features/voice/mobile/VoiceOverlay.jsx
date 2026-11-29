import { useState } from "react";
import { MBottomSheet, useColumnHost } from "@/components/ts/m/MSheet.jsx";
import {
  TITLE_ID,
  useHeldLook,
  useIsTeam,
  useReplyActions,
  useReplyLook,
} from "@/features/voice/shared.js";
import { closeSurface, surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { LangPickerBody } from "./LangPicker.jsx";
import ListeningSheet from "./ListeningSheet.jsx";
import PermissionSheet from "./PermissionSheet.jsx";
import ReplySheet from "./ReplySheet.jsx";
import { HeldBody, sheetGap } from "./replyParts.jsx";
import ThinkingSheet from "./ThinkingSheet.jsx";

/**
 * The bottom sheet of the voice loop, rendered by MobileShell inside the phone column. ONE sheet
 * stays open from the mic explainer through listening and saving to the reply; only its inside
 * changes. A scrim tap stops AND sends while listening, closes a reply, and does nothing while the
 * mic is being asked for or the answer is on its way.
 */
export default function VoiceOverlay() {
  const voice = useVoice();
  const { lang } = useLang();
  const t = useT();
  const sessionTeam = useIsTeam();
  const look = useReplyLook("phone");
  const heldLook = useHeldLook();
  const { onAction, onRow, onChip } = useReplyActions(look);
  const [picking, setPicking] = useState(false);
  const column = useColumnHost();
  const kind = surfaceKind(voice);
  const inLoop =
    kind === "permission" || kind === "listening" || kind === "thinking" || kind === "held";
  if (kind === null || (!inLoop && look === null)) return null;

  const team = voice._team ?? sessionTeam;
  const fixed = kind === "permission" || kind === "thinking" || kind === "held";
  // The wrong-language card opens the picker inside the same sheet; Done brings the card back.
  const pickerOpen = picking && kind !== "held" && look?.wrongLang;

  let inside;
  if (kind === "permission") {
    inside = <PermissionSheet onAllow={voice.allowMic} onType={voice.typeInstead} />;
  } else if (kind === "listening") {
    inside = <ListeningSheet secondsLeft={voice.secondsLeft} onStop={voice.stopListening} />;
  } else if (kind === "thinking") {
    inside = <ThinkingSheet heard={pickLine(lang, voice.heard)} />;
  } else if (kind === "held") {
    inside = heldLook ? (
      <HeldBody
        held={heldLook}
        speaking={voice.speaking === true}
        onStopSpeaking={voice.stopSpeaking}
        onAction={onAction}
        titleId={TITLE_ID}
      />
    ) : null;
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
      gap={kind === "held" || pickerOpen ? "14px" : sheetGap(look, team)}
      labelledBy={pickerOpen ? "speech-lang-title" : TITLE_ID}
      fallbackFocus={() => (column ?? document).querySelector("[data-dock-primary]")}
      scrimLabel={kind === "listening" ? t("shell.close") : undefined}
    >
      {inside}
    </MBottomSheet>
  );
}
