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
// en-web-listening: a 4px teal ring (#0f766e at 33% alpha) in front of the md shadow. Literal hex:
// the generator prints "var(--primary)55", which is not valid CSS.
const SHELL_RING = {
  ...SHELL,
  boxShadow: "0 0 0 4px #0f766e55, 0 4px 12px rgba(16,16,16,0.06), 0 16px 32px rgba(16,16,16,0.08)",
};
const HEADER = { display: "flex", alignItems: "center", gap: "10px" };
const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "999px",
  background: "var(--primary)",
};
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
 * PanelShell({ ring = false, label, children, ...rest })
 * A <section> (aria-label = `label` when given; the Ask panel has none). `ring` adds the teal
 * listening ring.
 */
export function PanelShell({ ring = false, label, children, ...rest }) {
  return (
    <section {...rest} aria-label={label} style={ring ? SHELL_RING : SHELL}>
      {children}
    </section>
  );
}

/** PanelMark({ icon = "mic" }): the 32px teal disc with a 16px white icon. */
export function PanelMark({ icon = "mic" }) {
  return (
    <span aria-hidden="true" style={MARK}>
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
export function PanelHeader({ variant = "voice", mark, title, hint, hintTitle }) {
  const ask = variant === "ask";
  return (
    <div style={HEADER}>
      <PanelMark icon={mark ?? (ask ? "message-circle" : "mic")} />
      <span style={ask ? TITLE_ASK : TITLE_VOICE}>{title}</span>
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
