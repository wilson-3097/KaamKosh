import { useEffect, useState } from "react";
import { useT } from "@/i18n/index.jsx";

// The waiting states of the Ask thread, so a question never jumps from nothing to a finished answer:
// "Listening" while the mic is open, "Transcribing" while a spoken question is turned into words,
// then "Thinking", "Looking through your jobs", "Calculating" and "Putting it together" one after the
// other until the answer comes. All of them stand still when the person asks for reduced motion.
const STEPS = 4;
const STEP_MS = 1600;

const DOTS = { display: "inline-flex", gap: "4px", alignItems: "center" };
const DOT = { width: "6px", height: "6px", borderRadius: "999px", background: "currentColor" };
const THINK = {
  display: "inline-flex",
  alignItems: "center",
  gap: "10px",
  alignSelf: "flex-start",
  padding: "12px 16px",
  borderRadius: "14px",
  background: "var(--surface-subtle)",
  color: "var(--ink-muted)",
  fontSize: "15px",
};
// steady while the answer is on its way; it goes when the answer card replaces this line (no blink)
const CARET = {
  width: "2px",
  height: "1em",
  background: "var(--primary)",
  marginLeft: "-6px",
};
const BARS = { display: "inline-flex", gap: "3px", alignItems: "center", height: "20px" };
const BAR = {
  width: "3px",
  height: "100%",
  borderRadius: "2px",
  background: "var(--primary)",
  transformOrigin: "center",
};

/** Three dots that breathe. */
export function Dots() {
  return (
    <span aria-hidden="true" style={DOTS}>
      <span className="kk-dot" style={DOT} />
      <span className="kk-dot kk-dot-2" style={DOT} />
      <span className="kk-dot kk-dot-3" style={DOT} />
    </span>
  );
}

/** Bars that dance while the mic is open. */
export function Waveform() {
  return (
    <span aria-hidden="true" style={BARS}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="kk-bar" style={{ ...BAR, animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}

/** Where the answer will be: dots and a line that moves on every second or so. */
export function ThinkingAnswer() {
  const t = useT();
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS - 1)), STEP_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <div role="status" aria-live="polite" data-part="waiting" className="kk-fade-in" style={THINK}>
      <Dots />
      <span key={step} className="kk-fade-in">
        {t(`w.ask.think.${step}`)}
      </span>
      <span aria-hidden="true" data-part="caret" style={CARET} />
    </div>
  );
}

/** The question while the mic is open: bars and "Listening". */
export function ListeningLine() {
  const t = useT();
  return (
    <div
      role="status"
      data-part="listening"
      className="kk-fade-in"
      style={{ ...THINK, color: "var(--ink)" }}
    >
      <Waveform />
      <span>{t("w.ask.listening")}</span>
    </div>
  );
}

/** The question while a recording is turned into words. */
export function TranscribingLine() {
  const t = useT();
  return (
    <span
      role="status"
      data-part="transcribing"
      style={{ display: "inline-flex", gap: "8px", alignItems: "center" }}
    >
      <Dots />
      {t("w.ask.transcribing")}
    </span>
  );
}
