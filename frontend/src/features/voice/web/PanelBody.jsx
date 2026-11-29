import { useHeldLook } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import HeardCard from "./HeardCard.jsx";
import HeldBlock from "./HeldBlock.jsx";
import { ListeningBlock } from "./ListeningBlock.jsx";
import ReplyCard from "./ReplyCard.jsx";

/**
 * PanelBody({ kind, look, onAction, onRow, onChip, onChangeLang })
 * What VoicePanel shows between its header and the mic row: the listening block, the heard card
 * (saving) or a reply. `look` is the replyLook of platform "web" when kind is "reply".
 */
export default function PanelBody({ kind, look, onAction, onRow, onChip, onChangeLang }) {
  const voice = useVoice();
  const held = useHeldLook();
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
  if (kind === "held" && held) return <HeldBlock look={held} onAction={onAction} />;
  if (kind === "reply" && look) {
    return (
      <ReplyCard
        look={look}
        onAction={onAction}
        onRow={onRow}
        onChip={onChip}
        onChangeLang={onChangeLang}
      />
    );
  }
  return null;
}
