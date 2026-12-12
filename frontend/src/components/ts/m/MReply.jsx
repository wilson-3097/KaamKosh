// The parts of a reply in the phone's bottom sheet, at phone scale (56px circle, 22px title,
// 19px line). Lifted from en-reply-saved, en-network, en-imran-history, en-salim-history and the
// pick rows of en-replies. The 44px heads of the replies board are the board's own scale.
import { Icon } from "@/components/ts/Icon.jsx";
import { TONE } from "@/components/ts/tokens.js";

const HEAD = { display: "flex", alignItems: "center", gap: "14px" };
const circle = (c) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "56px",
  height: "56px",
  flex: "none",
  borderRadius: "999px",
  background: c.soft,
  border: `1px solid ${c.line}`,
});
const CIRCLE = {
  success: circle(TONE.success),
  info: circle(TONE.info),
  warning: circle(TONE.warning),
  danger: circle(TONE.danger),
  primary: circle(TONE.primary),
  neutral: circle(TONE.neutral),
};
const HEAD_TITLE = { fontSize: "22px", fontWeight: "600" };
// en-salim-history: the title over "Job 141".
const HEAD_TEXT = { display: "flex", flexDirection: "column" };
const HEAD_SUBTITLE = { fontSize: "16px", color: "var(--ink-muted)" };

// en-reply-saved.
const LINE_19 = { margin: "0", fontSize: "17px", lineHeight: "1.4", color: "var(--ink)" };
// en-network: an error line is a little smaller and looser.
const LINE_18 = { margin: "0", fontSize: "16px", lineHeight: "1.45", color: "var(--ink)" };

// en-reply-saved "Speaking · tap to stop". Drawn as a <div>; a button here, so a tap stops it.
const SPEAKING = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--primary-text)",
  fontSize: "16px",
  fontWeight: "500",
};
// en-imran-history: the question that was heard.
const HEARD = { display: "flex", gap: "8px", fontSize: "16px", color: "var(--ink-muted)" };

// en-replies ("2 jobs found"): a job to tap. Drawn as a <button>.
const PICK_LIST = { display: "flex", flexDirection: "column", gap: "8px" };
const PICK = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "56px",
  padding: "8px 14px",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  fontFamily: "inherit",
  textAlign: "left",
  cursor: "pointer",
};
const PICK_TEXT = { flex: "1", display: "flex", flexDirection: "column" };
const PICK_TITLE = { fontSize: "16px", fontWeight: "600", color: "var(--ink)" };
const PICK_SUBTITLE = { fontSize: "15px", color: "var(--ink-muted)" };

/**
 * ReplyHead56({ tone, icon, title, subtitle, id }): the 56px tone circle with a 28px icon and
 * the 22px title. `subtitle` puts a grey 16px line under the title (a shop history answer).
 * `id` lands on the title, so the sheet can be named by it (labelledBy).
 */
export function ReplyHead56({ tone = "info", icon, title, subtitle, id }) {
  const key = CIRCLE[tone] ? tone : "info";
  return (
    <div data-tone={key} style={HEAD}>
      <span style={CIRCLE[key]}>
        <Icon name={icon} size={28} stroke={TONE[key].text} strokeWidth={2} />
      </span>
      {subtitle ? (
        <div style={HEAD_TEXT}>
          <span id={id} style={HEAD_TITLE}>
            {title}
          </span>
          <span style={HEAD_SUBTITLE}>{subtitle}</span>
        </div>
      ) : (
        <span id={id} style={HEAD_TITLE}>
          {title}
        </span>
      )}
    </div>
  );
}

/** ReplyLine({ size: "19"|"18", children }): the sentence of a reply, a <p>. "18" for errors. */
export function ReplyLine({ size = "19", children, ...rest }) {
  return (
    <p {...rest} style={String(size) === "18" ? LINE_18 : LINE_19}>
      {children}
    </p>
  );
}

/**
 * SpeakingRow({ onStop, children }): shown while the reply is being spoken. `children` is the
 * words ("Speaking · tap to stop"). A button: a tap calls onStop.
 */
export function SpeakingRow({ onStop, children, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      data-speech-control
      className="kk-btn-reset"
      style={SPEAKING}
      onClick={onStop}
    >
      <Icon name="volume-2" size={20} stroke="var(--primary-text)" strokeWidth={1.75} />
      {children}
    </button>
  );
}

/** HeardLine({ children }): the sentence that was heard, with the mic. It adds the curly quotes. */
export function HeardLine({ children, ...rest }) {
  return (
    <div {...rest} data-part="heard" style={HEARD}>
      <Icon name="mic" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
      <span>{`“${children}”`}</span>
    </div>
  );
}

/** PickList({ children }): the column that holds PickRow rows, 8px apart. */
export function PickList({ children, ...rest }) {
  return (
    <div {...rest} style={PICK_LIST}>
      {children}
    </div>
  );
}

/** PickRow({ title, subtitle, onClick, ...rest }): one job to tap inside a reply. */
export function PickRow({ title, subtitle, onClick, ...rest }) {
  return (
    <button {...rest} type="button" className="kk-hover-surface" style={PICK} onClick={onClick}>
      <span style={PICK_TEXT}>
        <span style={PICK_TITLE}>{title}</span>
        {subtitle ? <span style={PICK_SUBTITLE}>{subtitle}</span> : null}
      </span>
      <Icon name="chevron-right" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
    </button>
  );
}
