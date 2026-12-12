// The always-dark assistant card of the web side column. Lifted from en-web-voice-states (voice
// panel: header with the round mark, title and "Silent here"; the listening ring) and
// en-web-imran-hisaab (Ask panel: same shell without aria-label, message-circle mark, a title
// without flex and without its own colour, no hint).
import { Icon } from "@/components/ts/Icon.jsx";

const SHELL = {
  padding: "20px",
  borderRadius: "16px",
  background: "linear-gradient(180deg, var(--shell-raised), var(--shell-high))",
  boxShadow: "var(--shadow-md)",
  color: "#ffffff",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};
// en-web-listening: a 4px field-green ring (33% alpha) in front of the md shadow.
const SHELL_RING = {
  ...SHELL,
  boxShadow:
    "0 0 0 4px color-mix(in srgb, var(--field) 33%, transparent), 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)",
};
// tone "field" (the web voice panel): flat bright emerald with --field-ink text. The dark kit parts
// inside read these tokens, so re-pointing them re-colours the hints, toggle, composer and key caps.
// The mic orb and the toggle go black (--primary is --ink here).
const FIELD = {
  ...SHELL,
  background: "var(--field)",
  boxShadow: "none",
  color: "var(--field-ink)",
  "--on-shell": "var(--field-ink)",
  "--on-shell-muted": "color-mix(in srgb, var(--field-ink) 82%, transparent)",
  "--shell": "var(--field-chip)",
  "--shell-overlay": "var(--field-chip)",
  "--shell-line": "var(--field-rule)",
  "--primary": "var(--ink)",
  "--primary-hover": "#000000",
  "--primary-dark-text": "var(--field-ink)",
  "--primary-text": "var(--field-ink)",
};
const FIELD_RING = { ...FIELD, boxShadow: "0 0 0 4px var(--field-ink)" };
/** Puts the dark tokens back for a dark card that sits inside a tone "field" panel. */
export const DARK_VARS = {
  "--on-shell": "#ffffff",
  "--on-shell-muted": "#a7afae",
  "--shell": "#101212",
  "--shell-overlay": "#222626",
  "--shell-line": "#2a2e2e",
  "--primary": "#007a55",
  "--primary-hover": "#006446",
  "--primary-dark-text": "#1dc98c",
  "--primary-text": "#007a55",
};
const HEADER = { display: "flex", alignItems: "center", gap: "10px" };
const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary)",
};
const TITLE_FIELD = { flex: "1", fontSize: "16px", fontWeight: "600", color: "var(--field-ink)" };
const TITLE_VOICE = { flex: "1", fontSize: "16px", fontWeight: "500", color: "#ffffff" };
const TITLE_ASK = { fontSize: "16px", fontWeight: "500" };
const HINT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
// The mic button and the composer side by side.
const MIC_ROW = { display: "flex", alignItems: "center", gap: "10px" };

/**
 * PanelShell({ ring = false, tone, label, children, ...rest })
 * A <section> (aria-label = `label` when given; the Ask panel has none). `ring` adds the listening
 * ring. `tone="field"` is the flat emerald look; the default stays the dark card.
 */
export function PanelShell({ ring = false, tone, label, style: extra, children, ...rest }) {
  const style = tone === "field" ? (ring ? FIELD_RING : FIELD) : ring ? SHELL_RING : SHELL;
  return (
    <section {...rest} aria-label={label} style={extra ? { ...style, ...extra } : style}>
      {children}
    </section>
  );
}

/** PanelMark({ icon = "mic" }): the 32px teal disc with a 16px white icon. */
export function PanelMark({ icon = "mic", tone }) {
  return (
    <span
      aria-hidden="true"
      style={tone === "field" ? { ...MARK, background: "var(--ink)" } : MARK}
    >
      <Icon name={icon} size={16} stroke="#ffffff" strokeWidth={2} />
    </span>
  );
}

/**
 * PanelHeader({ variant = "voice", mark, title, hint, hintTitle })
 * variant "voice": mark "mic" by default, title takes the row (flex 1, white), then the hint
 * ("Silent here" with a 14px volume-2 icon and the `hintTitle` tooltip) when `hint` is given.
 * variant "ask": mark "message-circle" by default, the title alone (no flex, inherits white).
 */
export function PanelHeader({ variant = "voice", tone, mark, title, hint, hintTitle }) {
  const ask = variant === "ask";
  return (
    <div style={HEADER}>
      <PanelMark icon={mark ?? (ask ? "message-circle" : "mic")} tone={tone} />
      <span style={ask ? TITLE_ASK : tone === "field" ? TITLE_FIELD : TITLE_VOICE}>{title}</span>
      {!ask && hint ? (
        <span title={hintTitle} style={HINT}>
          <Icon name="volume-2" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** PanelMicRow({ children }): the row that holds MicButton52 and DarkComposer, 10px apart. */
export function PanelMicRow({ children }) {
  return <div style={MIC_ROW}>{children}</div>;
}
