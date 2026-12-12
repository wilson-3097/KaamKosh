import { CountdownRing } from "@/components/ts/CountdownRing.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { TONE } from "@/components/ts/tokens.js";
import HeardEdit from "@/features/voice/HeardEdit.jsx";
import ReadbackBulb from "@/features/voice/ReadbackBulb.jsx";
import ReadbackStatus from "@/features/voice/ReadbackStatus.jsx";
import {
  useHeldLook,
  useReadback,
  useReplyActions,
  useReplyLook,
} from "@/features/voice/shared.js";
import { phoneSurface } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const TITLE_ID = "voice-note-title";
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
// The read-back still waits for an answer: tinted, so it is not taken for a saved one.
const NOTE_WAITING = {
  ...NOTE,
  borderTop: "1px solid var(--primary-line)",
  background: "var(--primary-mist)",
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
const RING = {
  position: "relative",
  display: "inline-flex",
  flex: "none",
  width: "32px",
  height: "32px",
};
const RING_NUMBER = {
  position: "absolute",
  inset: "0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "13px",
  fontWeight: "600",
};
const TONE_ICON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
  width: "28px",
  height: "28px",
  borderRadius: "999px",
};
const ANSWERS = { display: "flex", gap: "8px" };
const ACTIONS = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px" };
// The kit's 40px icon button without the field row's pull, pushed to the end of the row.
const CLOSE = { margin: "0 -8px 0 auto" };

/** The read-back: the countdown, the sentence about to be saved, what was heard, Cancel and Save now. */
function HeldNote() {
  const voice = useVoice();
  const held = useHeldLook();
  const readback = useReadback();
  const { onAction } = useReplyActions(null);
  if (!held) return null;
  // Only then does anything hear a spoken "haan" or "nahi"; and with it on, nobody is reading the heard words.
  const handsFree = Boolean(voice.handsFree?.on && voice.handsFree.available);
  return (
    <section
      data-voice-note="held"
      data-review={held.review ? "true" : undefined}
      aria-labelledby={TITLE_ID}
      className="kk-fade-in"
      style={NOTE_WAITING}
    >
      <div style={TOP}>
        {held.review ? null : (
          <span
            style={RING}
            role="progressbar"
            aria-label={held.ringLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round((held.fraction ?? 0) * 100)}
          >
            <CountdownRing size={32} stroke={4} fraction={held.fraction} label={held.ringLabel} />
            <span style={RING_NUMBER}>{held.secondsLeft}</span>
          </span>
        )}
        <div style={TEXTS}>
          <div style={TITLE_ROW}>
            <span id={TITLE_ID} style={TITLE}>
              {held.title}
            </span>
            <ReadbackBulb />
          </div>
          <p style={LINE}>{held.line}</p>
          <ReadbackStatus readback={readback} />
          {handsFree && !held.review ? (
            <span style={SMALL}>{held.hint}</span>
          ) : held.heardSpans ? (
            <HeardEdit text={held.heardSpans.text}>
              <div data-part="heard" style={HEARD}>
                <Icon name="mic" size={14} stroke="var(--ink-muted)" strokeWidth={1.75} />
                <span style={ONE_LINE}>{`“${held.heardSpans.text}”`}</span>
              </div>
            </HeardEdit>
          ) : null}
        </div>
      </div>
      <div style={ANSWERS}>
        {held.actions.map((action) => (
          <MButton
            key={action.id}
            variant={action.primary ? "primary" : "secondary"}
            size="40"
            flex
            icon={action.icon}
            disabled={held.busy}
            onClick={() => onAction(action.id)}
          >
            {action.label}
          </MButton>
        ))}
      </div>
    </section>
  );
}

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
  if (!look) return null;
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
  if (voice.handsTurn || phoneSurface(voice) !== "note") return null;
  return voice.phase === "held" ? <HeldNote /> : <ReplyNote />;
}
