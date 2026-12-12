// The pieces of a reply inside the dark panel. Lifted from en-web-voice-states (reply card, tone
// chips in six dark tones, fact rows, job choice rows, the job context chip, kbd) and
// en-web-imran-hisaab (the suggestion chip of the Ask panel).
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE_DARK } from "@/components/ts/tokens.js";

// The reply card (gap 12) and the heard card (gap 10): black inset on the gradient.
const CARD_12 = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "14px",
  borderRadius: "var(--r-card-inner)",
  background: "var(--shell)",
  border: "1px solid var(--line-a-dark)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
};
const CARD_10 = { ...CARD_12, gap: "10px" };

// content-box: 36px + 1px border = 38px.
function chipStyle(tone) {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "36px",
    height: "36px",
    flex: "none",
    borderRadius: "999px",
    background: tone.soft,
    border: `1px solid ${tone.line}`,
    position: "relative",
  };
}
const CHIP_BY = Object.fromEntries(Object.entries(TONE_DARK).map(([k, v]) => [k, chipStyle(v)]));

const FACTS = {
  display: "flex",
  flexDirection: "column",
  borderTop: "1px solid var(--shell-line)",
};
const FACT = {
  display: "flex",
  gap: "12px",
  padding: "8px 0",
  borderBottom: "1px solid var(--shell-line)",
  fontSize: "14px",
};
const FACT_LABEL = { flex: "none", width: "92px", color: "var(--on-shell-muted)" };
const FACT_VALUE = { flex: "1", color: "#ffffff" };

const CHOICE = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "48px",
  padding: "6px 12px",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--line-a-dark)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  textDecoration: "none",
  textAlign: "left",
  fontFamily: "inherit",
  cursor: "pointer",
};
const CHOICE_TEXT = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
};
const CHOICE_TITLE = { fontSize: "14px", fontWeight: "500", color: "#ffffff" };
const CHOICE_SUB = { fontSize: "13px", color: "var(--on-shell-muted)" };
const CHOICE_LIST = { display: "flex", flexDirection: "column", gap: "6px" };

const CONTEXT = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "8px 12px",
  borderRadius: "8px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--line-a-dark)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
  fontSize: "13px",
  color: "var(--on-shell-muted)",
};
const CONTEXT_STRONG = { color: "#ffffff", fontWeight: "500" };

// content-box: 22px + 1px border = 24px.
const KBD = {
  display: "inline-flex",
  alignItems: "center",
  height: "22px",
  padding: "0 6px",
  borderRadius: "6px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "12px",
  fontWeight: "500",
};

// en-web-meena-hisaab (a <button>; en-web-imran-hisaab draws the same string on an <a>).
const SUGGESTION = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  minHeight: "36px",
  padding: "6px 12px",
  borderRadius: "999px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontSize: "13px",
  textDecoration: "none",
  textAlign: "left",
  fontFamily: "inherit",
  cursor: "pointer",
};
const SUGGESTION_CONTENT = { ...SUGGESTION, boxSizing: "content-box" };
const SUGGESTION_DOT = {
  width: "6px",
  height: "6px",
  borderRadius: "999px",
  background: "var(--data-coral)",
};
const SUGGESTION_LIST = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "8px",
};

/** ReplyCardShell({ gap = "12px", children, ...rest }): the black card; "10px" for the heard card. */
export function ReplyCardShell({ gap = "12px", children, ...rest }) {
  return (
    <div {...rest} style={gap === "10px" ? CARD_10 : CARD_12}>
      {children}
    </div>
  );
}

/**
 * ReplyIconChip({ tone = "neutral", icon })
 * The 36px round tone chip at the head of a reply: TONE_DARK fill and line, `icon` 18px, width 2,
 * in the tone's text colour (#d4d4d4 for neutral).
 */
export function ReplyIconChip({ tone = "neutral", icon }) {
  const key = CHIP_BY[tone] ? tone : "neutral";
  const ref = useRef(null);
  // Felt success: a short colour wash and a small pop when a success chip appears.
  useEffect(() => {
    const wash = ref.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (key !== "success" || reduce || !wash?.animate) return;
    wash.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 700, easing: "ease-out" });
    wash.parentElement?.animate(
      [{ transform: "scale(0.85)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }],
      { duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    );
  }, [key]);
  const glyph = <Icon name={icon} size={18} stroke={TONE_DARK[key].text} strokeWidth={2} />;
  return (
    <span aria-hidden="true" data-tone={key} style={CHIP_BY[key]}>
      {key === "success" ? (
        <span
          ref={ref}
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "999px",
            background: TONE_DARK.success.text,
            opacity: 0,
            pointerEvents: "none",
          }}
        />
      ) : null}
      {key === "success" && icon === "check" ? (
        <span className="kk-tick" style={{ display: "grid" }}>
          {glyph}
        </span>
      ) : (
        glyph
      )}
    </span>
  );
}

/** FactRows({ children }): the ruled list of FactRow under a reply line. */
export function FactRows({ children }) {
  return <div style={FACTS}>{children}</div>;
}

/** FactRow({ label, children }): a 92px muted label and the white value. */
export function FactRow({ label, children }) {
  return (
    <div style={FACT}>
      <span style={FACT_LABEL}>{label}</span>
      <span style={FACT_VALUE}>{children}</span>
    </div>
  );
}

/** JobChoiceList({ children }): the column of JobChoiceRow, 6px apart. */
export function JobChoiceList({ children }) {
  return <div style={CHOICE_LIST}>{children}</div>;
}

/**
 * JobChoiceRow({ title, subtitle, onClick, ...rest })
 * A <button type="button">: 14px white title over a 13px muted subtitle, chevron-right 16px.
 */
export function JobChoiceRow({ title, subtitle, onClick, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-hover-dark" style={CHOICE} onClick={onClick}>
      <span style={CHOICE_TEXT}>
        <span style={CHOICE_TITLE}>{title}</span>
        {subtitle !== undefined && subtitle !== null ? (
          <span style={CHOICE_SUB}>{subtitle}</span>
        ) : null}
      </span>
      <Icon name="chevron-right" size={16} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
    </button>
  );
}

/**
 * ContextChip({ label, note })
 * The job the panel speaks to: hash 14px, then `label` in white 500 ("Job 141 · Sharma ji · Swift")
 * and, after one space, the muted `note` ("· no name needed").
 */
export function ContextChip({ label, note }) {
  return (
    <div style={CONTEXT}>
      <Icon name="hash" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
      <span>
        <span style={CONTEXT_STRONG}>{label}</span>
        {note ? ` ${note}` : null}
      </span>
    </div>
  );
}

/** Kbd({ children }): a <kbd> key cap ("Space", "/", "Ctrl Z"). */
export function Kbd({ children }) {
  return <kbd style={KBD}>{children}</kbd>;
}

/** SuggestionList({ children }): the column of SuggestionChip, left-aligned, 8px apart. */
export function SuggestionList({ children }) {
  return <div style={SUGGESTION_LIST}>{children}</div>;
}

/**
 * SuggestionChip({ onClick, box = "border", children, ...rest })
 * A <button type="button"> pill: a 6px coral dot, then the question text (13px white).
 * box "content": the solo Hisaab chips (en-web-imran-hisaab), 50px.
 */
export function SuggestionChip({ onClick, box = "border", children, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      className="kk-hover-dark"
      style={box === "content" ? SUGGESTION_CONTENT : SUGGESTION}
      onClick={onClick}
    >
      <span aria-hidden="true" style={SUGGESTION_DOT} />
      {children}
    </button>
  );
}
