// The pieces of the web start pages that belong to this unit only (not in the kit): the labelled
// field, the OTP boxes, the error line, the stepper and the choice cards (the page frame is
// AuthPage.jsx). Every style is copied from the artboards' generated JSX.
import { cloneElement, useEffect, useId, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const FIELD = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink)",
};
const FIELD_ROW = { display: "flex", justifyContent: "space-between" };
const GROUP = {
  display: "flex",
  height: "44px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
const GROUP_INVALID = { ...GROUP, border: "1px solid var(--danger-solid)" };
const PREFIX = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0 12px",
  borderRight: "1px solid var(--line)",
  color: "var(--ink-muted)",
  fontSize: "15px",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  padding: "0 12px",
  fontFamily: "inherit",
  fontSize: "15px",
  color: "var(--ink)",
  background: "transparent",
};
const HELP = { fontSize: "13px", fontWeight: "400", color: "var(--ink-muted)" };
const FIELDSET = {
  margin: "0",
  padding: "0",
  border: "0",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const LEGEND = { fontSize: "14px", fontWeight: "500", padding: "0", marginBottom: "6px" };
const OTP_ROW = { display: "flex", gap: "10px" };
const OTP_BOX = {
  width: "56px",
  height: "56px",
  boxSizing: "border-box",
  textAlign: "center",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "22px",
  fontWeight: "600",
  color: "var(--ink)",
};
const OTP_BOX_INVALID = { ...OTP_BOX, border: "1px solid var(--danger-solid)" };
const ERROR_LINE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--danger-text)",
};
const DIVIDER = { borderTop: "1px solid var(--line)" };
const STEPPER = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexWrap: "wrap",
  gap: "16px 24px",
};
const STEP_ITEM = { display: "flex", gap: "12px", alignItems: "flex-start" };
const STEP_TEXT = { display: "flex", flexDirection: "column", gap: "2px" };
const STEP_VALUE = { fontSize: "13px", color: "var(--ink-muted)" };
const DOT_DONE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  background: "var(--primary)",
};
const DOT_CURRENT = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  border: "2px solid var(--primary)",
  boxSizing: "border-box",
  color: "var(--primary-text)",
  fontSize: "13px",
  fontWeight: "600",
};
// Not drawn on any artboard: the upcoming dot is the current dot in the hairline colour with a
// muted number.
const DOT_UPCOMING = {
  ...DOT_CURRENT,
  border: "2px solid var(--line)",
  color: "var(--ink-muted)",
};
const TITLE_DONE = { fontSize: "14px", fontWeight: "500" };
const TITLE_CURRENT = { fontSize: "14px", fontWeight: "600" };
const QUESTION = { fontSize: "16px", fontWeight: "600" };
const CHOICES = { display: "flex", flexWrap: "wrap", gap: "10px" };
const CHOICE = {
  flex: "1 1 200px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  padding: "16px",
  borderRadius: "12px",
  cursor: "pointer",
  border: "1px solid var(--line)",
  background: "var(--surface)",
};
const CHOICE_ON = {
  ...CHOICE,
  border: "2px solid var(--primary)",
  background: "var(--primary-soft)",
};
const CHOICE_TOP = { display: "flex", alignItems: "center", justifyContent: "space-between" };
const RADIO = { width: "18px", height: "18px", accentColor: "var(--primary)" };
const CHOICE_TITLE = { fontSize: "15px", fontWeight: "600" };
const CHOICE_HELP = { fontSize: "13px", lineHeight: "1.45", color: "var(--ink-muted)" };
const BUTTONS = { display: "flex", justifyContent: "space-between", gap: "8px" };
const SWITCH = {
  display: "flex",
  justifyContent: "center",
  gap: "6px",
  fontSize: "14px",
  color: "var(--ink-muted)",
};
const LINK_BUTTON = {
  fontWeight: "500",
  color: "var(--primary-text)",
  textDecoration: "underline",
  fontSize: "inherit",
};

/** The card heading: the 24px title and, when given, its muted line under it. */
export function CardHeading({ title, subtitle }) {
  const heading = <h1 style={{ margin: "0", fontSize: "24px", fontWeight: "600" }}>{title}</h1>;
  if (!subtitle) return heading;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {heading}
      <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>{subtitle}</span>
    </div>
  );
}

/**
 * Field({ label, link, prefix, help, invalid, children }): the labelled one-line field. `link` is
 * the trailing node of the label row ("Change"). `prefix` the addon ("+91"). `children` the one
 * <input> (give it `style={FIELD_INPUT}`); the Field gives it the id its <label> points at. The
 * label wraps only the label words: a button inside a <label> would take over the label.
 */
export function Field({ label, link, prefix, help, errorId, invalid = false, children }) {
  const id = useId();
  const helpId = useId();
  return (
    <div style={FIELD}>
      <span style={FIELD_ROW}>
        <label htmlFor={id}>{label}</label>
        {link ?? null}
      </span>
      <span className="kk-field" style={invalid ? GROUP_INVALID : GROUP}>
        {prefix ? <span style={PREFIX}>{prefix}</span> : null}
        {cloneElement(children, {
          id,
          "aria-describedby":
            [help ? helpId : null, errorId].filter(Boolean).join(" ") || undefined,
          "aria-invalid": invalid ? "true" : undefined,
        })}
      </span>
      {help ? (
        <span id={helpId} style={HELP}>
          {help}
        </span>
      ) : null}
    </div>
  );
}

/** The style of the <input> inside a Field. */
export const FIELD_INPUT = INPUT;

/** The small underlined action in a label row ("Change"): a button that reads as a link. */
export function LinkButton({ onClick, children }) {
  return (
    <button type="button" className="kk-btn-reset" style={LINK_BUTTON} onClick={onClick}>
      {children}
    </button>
  );
}

/** The red line under a field: a warning triangle and the words. */
export function ErrorLine({ id, children }) {
  if (!children) return null;
  return (
    <span id={id} role="alert" style={ERROR_LINE}>
      <Icon name="triangle-alert" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </span>
  );
}

/**
 * OtpFieldset({ value, onChange, onComplete, invalid, error, autoFocus }): "OTP" and four
 * boxes with the error line under them. `value` is the digits typed so far (up to 4). After a wrong
 * OTP (`invalid`) the red digits stay, and the next digit typed starts a new entry. A paste or an
 * autofill of several digits fills the boxes; the fourth digit calls `onComplete(digits)`.
 */
export function OtpFieldset({
  value,
  onChange,
  onComplete,
  invalid = false,
  error,
  autoFocus = false,
}) {
  const t = useT();
  const boxes = useRef([]);
  const look = invalid ? OTP_BOX_INVALID : OTP_BOX;

  // After a wrong OTP the first box takes the focus with its digit selected: the next key replaces it.
  useEffect(() => {
    if (invalid) {
      const first = boxes.current[0];
      first?.focus();
      first?.select();
    }
  }, [invalid]);

  const put = (next, focus) => {
    onChange(next);
    boxes.current[Math.min(focus, 3)]?.focus();
    if (next.length === 4) onComplete?.(next);
  };

  return (
    <fieldset style={FIELDSET}>
      <legend style={LEGEND}>{t("w.start.otp")}</legend>
      <div style={OTP_ROW}>
        {[0, 1, 2, 3].map((i) => (
          <input
            key={i}
            ref={(node) => {
              boxes.current[i] = node;
            }}
            type="tel"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={t("w.start.otpDigit", { n: i + 1 })}
            aria-invalid={invalid ? "true" : undefined}
            // biome-ignore lint/a11y/noAutofocus: the number was just typed; the OTP is the next thing
            autoFocus={autoFocus && i === 0}
            value={value[i] ?? ""}
            style={look}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "");
              if (digits === "") {
                put(value.slice(0, i), i);
                return;
              }
              const base = invalid ? "" : value.slice(0, i);
              const typed = invalid
                ? (event.nativeEvent?.data ?? digits).replace(/\D/g, "") || digits
                : digits;
              const next = (base + typed).slice(0, 4);
              put(next, next.length);
            }}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !value[i] && i > 0) {
                event.preventDefault();
                put(value.slice(0, i - 1), i - 1);
              }
            }}
          />
        ))}
      </div>
      <ErrorLine>{error}</ErrorLine>
    </fieldset>
  );
}

/** The line under the primary button: "New here? Sign up". */
export function SwitchLine({ children }) {
  return <div style={SWITCH}>{children}</div>;
}

/** The hairline between the stepper and the step's content. */
export function Divider() {
  return <div style={DIVIDER} />;
}

/**
 * Stepper({ steps }): `steps = [{ key, title, value, state, number }]`, state "done" | "current" |
 * "upcoming". A done step shows a check and its value under the title.
 */
export function Stepper({ steps }) {
  return (
    <ol style={STEPPER}>
      {steps.map((step) => (
        <li
          key={step.key}
          style={STEP_ITEM}
          aria-current={step.state === "current" ? "step" : undefined}
        >
          {step.state === "done" ? (
            <span style={DOT_DONE}>
              <Icon name="check" size={16} stroke="#ffffff" strokeWidth={2.5} />
            </span>
          ) : (
            <span style={step.state === "current" ? DOT_CURRENT : DOT_UPCOMING}>{step.number}</span>
          )}
          <div style={STEP_TEXT}>
            <span style={step.state === "current" ? TITLE_CURRENT : TITLE_DONE}>{step.title}</span>
            {step.value ? <span style={STEP_VALUE}>{step.value}</span> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The question over the choice cards. */
export function Question({ id, children }) {
  return (
    <span id={id} style={QUESTION}>
      {children}
    </span>
  );
}

/**
 * ChoiceRow({ labelledBy, children }): the wrapping row of ChoiceCards, a radio group.
 */
export function ChoiceRow({ labelledBy, children }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} style={CHOICES}>
      {children}
    </div>
  );
}

/**
 * ChoiceCard({ icon, title, help, selected, onSelect }): a <label> around a native radio
 * (`name="kind"`); the selected card has the 2px teal border and the soft fill.
 */
export function ChoiceCard({ icon, title, help, selected, onSelect }) {
  return (
    <label style={selected ? CHOICE_ON : CHOICE}>
      <span style={CHOICE_TOP}>
        <Icon name={icon} size={22} stroke="var(--ink)" strokeWidth={1.75} />
        <input type="radio" name="kind" checked={selected} onChange={onSelect} style={RADIO} />
      </span>
      <span style={CHOICE_TITLE}>{title}</span>
      <span style={CHOICE_HELP}>{help}</span>
    </label>
  );
}

/** The row of the card's Back and forward buttons. */
export function ButtonRow({ children }) {
  return <div style={BUTTONS}>{children}</div>;
}
