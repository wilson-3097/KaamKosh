import { Surface, useWide } from "@/components/kk";
import { AnswerView } from "./AnswerView.jsx";
import { ListeningView } from "./ListeningView.jsx";
import { MessageView } from "./MessageView.jsx";
import { MicPermissionView } from "./MicPermissionView.jsx";
import { QuestionView } from "./QuestionView.jsx";
import { SavedView } from "./SavedView.jsx";
import { TITLE_ID } from "./shared.js";
import { ThinkingView } from "./ThinkingView.jsx";
import { useVoice } from "./VoiceProvider.jsx";

/**
 * Which surface the voice loop's state asks for, or null when nothing is open:
 * permission | listening | thinking | saved | answer | question | message.
 */
export function surfaceKind({ phase, response, localError }) {
  if (phase === "permission" || phase === "listening" || phase === "thinking") return phase;
  if (phase !== "reply") return null;
  if (localError === "network" || localError === "not_heard") return "message";
  if (!response) return null;
  const kind = response.card?.kind;
  if (kind === "saved" || kind === "answer" || kind === "question") return kind;
  return "message";
}

/**
 * The one surface of the voice loop: a bottom sheet on the phone, a pop-up card on the web.
 * It stays open from the first word to the last OK and only its inside changes.
 * Closing (scrim, Escape): while listening it stops and sends; while the API works it waits;
 * otherwise it dismisses.
 */
export function ReplySurface() {
  const voice = useVoice();
  const wide = useWide();
  const kind = surfaceKind(voice);
  const { response, localError, stopListening, dismiss } = voice;

  function close() {
    if (kind === "listening") stopListening();
    else if (kind !== "thinking") dismiss();
  }

  return (
    <Surface
      open={kind !== null}
      onClose={close}
      labelledBy={TITLE_ID}
      focusKey={kind}
      className={wide ? "max-h-[calc(100dvh-120px)]" : undefined}
    >
      {kind === "permission" ? <MicPermissionView /> : null}
      {kind === "listening" ? <ListeningView /> : null}
      {kind === "thinking" ? <ThinkingView /> : null}
      {kind === "saved" ? <SavedView response={response} /> : null}
      {kind === "answer" ? <AnswerView response={response} /> : null}
      {kind === "question" ? <QuestionView response={response} /> : null}
      {kind === "message" ? <MessageView response={response} localError={localError} /> : null}
    </Surface>
  );
}
