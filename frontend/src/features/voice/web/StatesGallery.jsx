import { StaticVoice } from "@/features/voice/dev/StaticVoice.jsx";
import { useLang } from "@/i18n/index.jsx";
import VoicePanel from "./VoicePanel.jsx";

// web-voice-states: the board's own frame.
const ROOT = {
  width: "1600px",
  boxSizing: "border-box",
  padding: "48px",
  background: "var(--surface-page)",
  fontFamily: "Inter, 'Noto Sans Devanagari', system-ui, sans-serif",
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
  gap: "32px",
};
const HEAD = { display: "flex", flexDirection: "column", gap: "8px" };
const H1 = { margin: "0", fontSize: "28px", fontWeight: "600" };
const LEDE = {
  margin: "0",
  fontSize: "16px",
  lineHeight: "1.5",
  color: "var(--ink-muted)",
  maxWidth: "900px",
};
const GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "24px",
  alignItems: "start",
};
const COLUMN = { display: "flex", flexDirection: "column", gap: "32px" };
const STATE = { display: "flex", flexDirection: "column", gap: "10px" };
const CAPTION = { fontSize: "14px", color: "var(--ink-muted)" };

// Documentation text of the board (not UI): the same captions in both languages, as drawn.
const TITLE = { en: "Voice panel: every state", hi: "Voice panel: हर हालत" };
const TEXT = {
  en: "On a wide screen the voice lives in the right column, always open, beside the data it changes. Space starts and stops, / types, Ctrl Z undoes. Replies are shown, not spoken.",
  hi: "बड़ी screen पर voice दाईं तरफ़ हमेशा खुला रहता है, उसी data के पास जिसे वो बदलता है। Space से शुरू और बंद, / से लिखें, Ctrl Z से हटाएँ। जवाब दिखते हैं, बोले नहीं जाते।",
};

// Column by column, top to bottom: [state, caption, preview name, context].
const COLUMNS = [
  [
    ["S1", "Ready · P0", "idle"],
    ["S2", "Saved · P0", "saved-shop-s2"],
    ["S3", "No job for the name · P1.1", "new_job_q"],
    ["S4", "Correction · P1.2", "correction"],
    ["S5", "No mic here, or no speech key: text only · P0", "nomic"],
  ],
  [
    ["S6", "Ready on a job page: no name needed · P0", "idle", "Job 141 · Sharma ji · Swift"],
    ["S7", "Undo · button, Ctrl Z or “hata do” · P0", "removed"],
    ["S8", "Duplicate guard · P1.1", "duplicate"],
    ["S9", "Not understood · P0", "not_understood"],
    ["S10", "Job locked after the OK · P1.3", "job_closed"],
  ],
  [
    ["S11", "Listening, 25 s cap · P0", "listening18"],
    ["S12", "Several jobs fit · P0: nothing saved", "matches"],
    ["S13", "Amount not clear · P0", "no_amount"],
    ["S14", "Nothing heard · P0", "not_heard"],
    ["S15", "“Sab theek hai” · P1.3", "confirmed"],
  ],
  [
    ["S16", "Heard, saving · P0", "thinking"],
    ["S17", "Which job? · P1.1", "which_job"],
    ["S18", "Two amounts · P0", "two_amounts"],
    ["S19", "No network: recording kept · P0", "network"],
    ["S20", "Not built yet / no answer", "not_yet"],
  ],
];

/**
 * PLACEHOLDER (step F4; unit U7 owns this file afterwards). DEV only, at /dev/voice-states: the
 * 20 states of the web voice panel as the board web-voice-states draws them, each from a fixture.
 */
export default function StatesGallery() {
  const { lang } = useLang();
  return (
    <div style={ROOT}>
      <div style={HEAD}>
        <h1 style={H1}>{TITLE[lang]}</h1>
        <p style={LEDE}>{TEXT[lang]}</p>
      </div>
      <div style={GRID}>
        {COLUMNS.map((column) => (
          <div key={column[0][0]} style={COLUMN}>
            {column.map(([state, caption, preview, context]) => (
              <div key={state} data-state={state} style={STATE}>
                <span style={CAPTION}>{caption}</span>
                <StaticVoice name={preview}>
                  <VoicePanel screen="jobs" context={context ?? null} />
                </StaticVoice>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
