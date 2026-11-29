import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import HeardCard from "./HeardCard.jsx";
import { ListeningBlock } from "./ListeningBlock.jsx";
import ReplyCard from "./ReplyCard.jsx";

/**
 * PanelBody({ kind, look, onAction, onRow })
 * What VoicePanel shows between its header and the mic row: the listening block, the heard card
 * (saving) or a reply. `look` is the replyLook of platform "web" when kind is "reply".
 */
export default function PanelBody({ kind, look, onAction, onRow }) {
  const voice = useVoice();
  if (kind === "listening") {
    return (
      <ListeningBlock
        levels={voice.levels}
        secondsLeft={voice.secondsLeft}
        onStop={voice.stopListening}
      />
    );
  }
  if (kind === "thinking") return <HeardCard heard={voice.heard} />;
  if (kind === "reply" && look) return <ReplyCard look={look} onAction={onAction} onRow={onRow} />;
  return null;
}
