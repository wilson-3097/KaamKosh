import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { useReplyActions, useReplyLook } from "@/features/voice/shared.js";
import { surfaceKind } from "@/features/voice/surface.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import PanelBody from "./PanelBody.jsx";

// en-gap-web-states: the cards of the web voice panel that the first board did not have.
const ROOT = {
  width: "1440px",
  boxSizing: "border-box",
  padding: "48px",
  background: "var(--surface-page)",
  fontFamily:
    "Inter, 'Noto Sans Devanagari', 'Noto Sans Kannada', 'Noto Sans Bengali', 'Noto Sans Tamil', system-ui, sans-serif",
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
  gap: "32px",
};
const HEAD = { display: "flex", flexDirection: "column", gap: "8px" };
const H1 = { margin: "0", fontSize: "28px", fontWeight: "600" };
const LEDE = { margin: "0", fontSize: "16px", color: "var(--ink-muted)", maxWidth: "980px" };
const GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "20px",
  alignItems: "start",
};
const COLUMN = { display: "flex", flexDirection: "column", gap: "24px" };
const STATE = { display: "flex", flexDirection: "column", gap: "10px" };
const CAPTION = { fontSize: "14px", color: "var(--ink-muted)" };
const SHELL = {
  padding: "16px",
  borderRadius: "16px",
  background: "linear-gradient(180deg, var(--shell-raised), var(--shell-high))",
  boxShadow: "var(--shadow-md)",
  color: "#ffffff",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};

// Column by column: [caption, preview name (features/voice/dev/previews.js)]. Documentation text of
// the board, as drawn.
export const GAP_STATES = [
  [
    ["1 · Read-back, waiting", "held"],
    ["D · Given up after 2 min", "held-gave_up"],
    ["2 · Correction, before to after", "correction_solo"],
    ["D, H · Advance, no bill yet", "advance"],
    ["17 · Place changed", "edit_place"],
    ["16 · ask_status", "ask_status"],
    ["28 · Edit on a locked job", "edit_locked"],
  ],
  [
    ["1 · Cancelled", "held-cancelled"],
    ["5 · Repeat payment", "repeat_payment"],
    ["H · Only filler", "nothing_saved"],
    ["H · Discount", "discount"],
    ["18 · Scheduled", "schedule"],
    ["16 · ask_mine", "ask_mine"],
    ["D · Speech failed", "speech_down"],
  ],
  [
    ["1 · No answer in 20 s", "held-no_answer"],
    ["6 · Too fast", "slow_down-seconds"],
    ["C · Payment on a closed job", "payment_noted"],
    ["20 · Remove a job", "remove_job"],
    ["19 · Approved by voice", "decide"],
    ["9, 29 · Technician refusal", "not_allowed"],
    ["D · Recording too long", "too_large"],
  ],
  [
    ["4 · Job changed meanwhile", "held-drifted"],
    ["3 · Unusual amount", "amount_unusual"],
    ["C · Which job? for a payment", "which_job-payment"],
    ["21 · Moved to the other job", "other_one"],
    ["15 · Insight in the reply", "insight"],
    ["9 · hisaabNotYours", "hisaab_not_yours"],
    ["F · Wrong language?", "lang_wrong"],
  ],
];

/** One card: what the panel body draws for the state the voice context is in. */
function Card() {
  const voice = useVoice();
  const look = useReplyLook("web");
  const { onAction, onRow, onChip } = useReplyActions(look);
  const kind = surfaceKind(voice);
  const body = kind === "held" ? "held" : kind === null ? null : "reply";
  return (
    <div style={SHELL}>
      {body ? (
        <PanelBody kind={body} look={look} onAction={onAction} onRow={onRow} onChip={onChip} />
      ) : null}
    </div>
  );
}

/**
 * DEV: every card of en-gap-web-states, each from its fixture (`?voice=<name>` draws the same
 * state in the app).
 */
export default function GapStatesGallery() {
  return (
    <div style={ROOT}>
      <div style={HEAD}>
        <h1 style={H1}>Web voice panel: receipts, read-back and refusals</h1>
        <p style={LEDE}>
          The same receipts as the phone board, inside the voice panel in the right column. Text
          comes from the server as sent. Space, / and Ctrl Z still work.
        </p>
      </div>
      <div style={GRID}>
        {GAP_STATES.map((column) => (
          <div key={column[0][1]} style={COLUMN}>
            {column.map(([caption, name]) => (
              <div key={name} data-state={name} style={STATE}>
                <span style={CAPTION}>{caption}</span>
                <StaticVoice name={name}>
                  <Card />
                </StaticVoice>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
