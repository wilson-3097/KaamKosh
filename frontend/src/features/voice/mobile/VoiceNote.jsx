import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { TONE } from "@/components/ts/tokens.js";
import HeardEdit from "@/features/voice/HeardEdit.jsx";
import ReadbackStatus from "@/features/voice/ReadbackStatus.jsx";
import { useReadback, useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { phoneSurface } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { cardDrawsTurn, isMissLook } from "./missLook.ts";

// A strip in the page's own flow, above the mic row: no scrim, so the page behind scrolls and takes taps.
const NOTE = {
  flex: "none",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  padding: "10px 16px",
  borderTop: "1px solid var(--line)",
  background: "var(--surface)",
};
const TOP = { display: "flex", alignItems: "flex-start", gap: "10px" };
const TEXTS = { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" };
const TITLE_ROW = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" };
const TITLE = { fontSize: "15px", lineHeight: "20px", fontWeight: "600" };
const LINE = { margin: "0", fontSize: "16px", lineHeight: "1.4", overflowWrap: "anywhere" };
const SMALL = { fontSize: "13px", lineHeight: "18px", color: "var(--ink-muted)" };
const HEARD = { ...SMALL, display: "flex", alignItems: "center", gap: "6px", minWidth: "0" };
const ONE_LINE = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
const QUIET = { ...SMALL, color: "var(--warning-text)" };
const BADGE = { height: "24px", padding: "0 8px", fontSize: "13px" };
const TONE_ICON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
  width: "28px",
  height: "28px",
  borderRadius: "999px",
};
const ACTIONS = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" };
// The kit's 40px icon button without the field row's pull, pushed to the end of the row.
const CLOSE = { margin: "0 -8px 0 auto" };

/**
 * A save or a short message: tone, title, the server's sentence, then its buttons, Details (the full sheet) and
 * close. Undo comes first, under where Cancel was and away from where Save now was: a second tap meant for the
 * read-back must not undo the save.
 */
function ReplyNote() {
  const t = useT();
  const voice = useVoice();
  const readback = useReadback();
  const look = useReplyLook("phone");
  const { onAction } = useReplyActions(look);
  // "I did not catch that" is the voice screen's, not a note.
  if (!look || isMissLook(look)) return null;
  const tone = TONE[look.tone] ? look.tone : "info";
  const c = TONE[tone];
  return (
    <div
      data-voice-note="reply"
      data-reply={look.id}
      data-tone={tone}
      className="kk-fade-in"
      style={NOTE}
    >
      <div style={TOP}>
        <span style={{ ...TONE_ICON, background: c.soft, border: `1px solid ${c.line}` }}>
          <Icon name={look.icon} size={16} stroke={c.text} strokeWidth={2} />
        </span>
        <div role="status" style={TEXTS}>
          <div style={TITLE_ROW}>
            <span style={TITLE}>{look.title}</span>
            {look.payBadge ? (
              <MBadge tone={look.payBadge.tone} icon={look.payBadge.icon} style={BADGE}>
                {look.payBadge.label}
              </MBadge>
            ) : null}
          </div>
          {look.line ? <p style={LINE}>{look.line}</p> : null}
          <ReadbackStatus readback={readback} />
          {look.heardSpans && !voice.handsFree?.on ? (
            <HeardEdit text={look.heardSpans.text}>
              <div data-part="heard" style={HEARD}>
                <Icon name="mic" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
                <span style={ONE_LINE}>{`“${look.heardSpans.text}”`}</span>
              </div>
            </HeardEdit>
          ) : null}
          {look.quietNote ? <span style={QUIET}>{look.quietNote}</span> : null}
        </div>
      </div>
      <div style={ACTIONS}>
        {look.actions
          .filter((action) => action.id !== "ok")
          .map((action) => (
            <MButton
              key={action.id}
              variant={action.primary ? "primary" : "secondary"}
              size="40"
              icon={action.icon}
              onClick={() => onAction(action.id)}
            >
              {action.label}
            </MButton>
          ))}
        <MButton variant="secondary" size="40" onClick={() => voice.openDetail()}>
          {t("gap.customer.details")}
          <Icon name="chevron-right" size={18} stroke="var(--ink-muted)" strokeWidth={2} />
        </MButton>
        <MIconButton
          variant="ghost40"
          icon="x"
          label={t("shell.close")}
          style={CLOSE}
          onClick={() => voice.dismiss()}
        />
      </div>
    </div>
  );
}

/**
 * The read-back and a short reply on the phone, drawn by VoiceDock above its mic row. Not a dialog: nothing behind
 * it is blocked, the mic stays in reach, and it draws nothing when the loop has neither (see phoneSurface). A
 * question, an answer and the full view of a reply (Details) are VoiceOverlay's sheet.
 */
export default function VoiceNote() {
  const voice = useVoice();
  // The hands-free card draws this wake-word turn.
  if (cardDrawsTurn(voice) || phoneSurface(voice) !== "note") return null;
  return <ReplyNote />;
}
