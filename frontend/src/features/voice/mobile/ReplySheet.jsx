import { TITLE_ID } from "@/features/voice/shared.js";
import { ReplyBody } from "./replyParts.jsx";

/**
 * The inside of the sheet while a reply is on show. `look`: replyLook({ platform: "phone" }).
 * Props: look, team, speaking, onStopSpeaking(), onAction(id), onRow(row).
 */
export default function ReplySheet({
  look,
  team,
  speaking,
  onStopSpeaking,
  onAction,
  onRow,
  onChip,
  onPickLang,
}) {
  return (
    <ReplyBody
      look={look}
      team={team}
      speaking={speaking}
      onStopSpeaking={onStopSpeaking}
      onAction={onAction}
      onRow={onRow}
      onChip={onChip}
      onPickLang={onPickLang}
      titleId={TITLE_ID}
    />
  );
}
