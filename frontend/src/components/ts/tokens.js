// Values shared by more than one kit file. Colours are token variables (src/index.css).

export const FONT =
  "Inter, 'Noto Sans Devanagari', 'Noto Sans Kannada', 'Noto Sans Bengali', 'Noto Sans Tamil', system-ui, sans-serif";
export const SERIF = "'Instrument Serif', 'Iowan Old Style', Georgia, serif";
export const SCRIM = "rgba(16,16,16,0.5)";
export const SCRIM_WEB = "rgba(16,16,16,0.55)";
export const PANEL_GRADIENT = "linear-gradient(180deg, var(--shell-raised), var(--shell-high))";

/** Light tones: phone badges, reply heads, web badges, stat icon chips. */
export const TONE = {
  success: {
    soft: "var(--success-soft)",
    line: "var(--success-line)",
    text: "var(--success-text)",
  },
  info: { soft: "var(--info-soft)", line: "var(--info-line)", text: "var(--info-text)" },
  warning: {
    soft: "var(--warning-soft)",
    line: "var(--warning-line)",
    text: "var(--warning-text)",
  },
  danger: { soft: "var(--danger-soft)", line: "var(--danger-line)", text: "var(--danger-text)" },
  primary: {
    soft: "var(--primary-soft)",
    line: "var(--primary-line)",
    text: "var(--primary-text)",
  },
  neutral: { soft: "var(--surface-subtle)", line: "var(--line)", text: "var(--ink-muted)" },
};

/** Dark tones: the web voice panel's reply chips on the shell. */
export const TONE_DARK = {
  success: {
    soft: "var(--success-soft-dark)",
    line: "var(--success-line-dark)",
    text: "var(--success-text-dark)",
  },
  info: {
    soft: "var(--info-soft-dark)",
    line: "var(--info-line-dark)",
    text: "var(--info-text-dark)",
  },
  warning: {
    soft: "var(--warning-soft-dark)",
    line: "var(--warning-line-dark)",
    text: "var(--warning-text-dark)",
  },
  danger: {
    soft: "var(--danger-soft-dark)",
    line: "var(--danger-line-dark)",
    text: "var(--danger-text-dark)",
  },
  primary: {
    soft: "var(--primary-dark-soft)",
    line: "var(--primary-dark-line)",
    text: "var(--primary-dark-text)",
  },
  neutral: { soft: "var(--shell-overlay)", line: "var(--shell-line)", text: "#d4d4d4" },
};
