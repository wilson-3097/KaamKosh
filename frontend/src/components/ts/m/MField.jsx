// The phone form fields: a label over a 56px box, the +91 mobile field, the error line and the
// 3-row text box. Lifted from en-login, en-signup-name, en-otp and en-type-mode.
import { createContext, useContext } from "react";
import { Icon } from "@/components/ts/Icon.jsx";

// en-login: the label wraps its words and the box.
const LABEL_8 = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};
// en-type-mode: the same label over the text box, 6px apart.
const LABEL_6 = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--ink)",
};
const HELPER = { fontSize: "16px", fontWeight: "400", color: "var(--ink-muted)" };

const SHELL = {
  display: "flex",
  height: "56px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
// Not drawn for the 56px box: the border colour of the OTP boxes in error (en-otp).
const SHELL_ERROR = {
  display: "flex",
  height: "56px",
  border: "1px solid var(--danger-solid)",
  borderRadius: "8px",
  overflow: "hidden",
  background: "var(--surface)",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  padding: "0 14px",
  fontFamily: "inherit",
  fontSize: "18px",
  color: "var(--ink)",
  background: "transparent",
  outlineOffset: "-2px",
};
const PREFIX = {
  display: "inline-flex",
  alignItems: "center",
  padding: "0 12px",
  borderRight: "1px solid var(--line)",
  color: "var(--ink-muted)",
  fontSize: "18px",
};

// en-otp.
const ERROR_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "16px",
  fontWeight: "500",
};

// en-type-mode.
const TEXTAREA = {
  boxSizing: "border-box",
  width: "100%",
  resize: "none",
  padding: "12px 14px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "17px",
  lineHeight: "24px",
  color: "var(--ink)",
  background: "var(--surface)",
};
const TEXTAREA_ERROR = {
  boxSizing: "border-box",
  width: "100%",
  resize: "none",
  padding: "12px 14px",
  border: "1px solid var(--danger-solid)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "17px",
  lineHeight: "24px",
  color: "var(--ink)",
  background: "var(--surface)",
};

// True inside an MField that has an error: its box turns red.
const FieldInvalid = createContext(false);

/** "9000000001" is shown as "90000 00001". */
function grouped(digits) {
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

/**
 * The ten digits of what was typed, pasted or filled in. A whole number that came with the
 * country code ("+91 90000 00001") or a leading 0 loses that prefix, not its last digits.
 */
export function mobileDigits(text) {
  let digits = String(text ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/**
 * MErrorLine({ icon, children }): the red line with a warning triangle. role="alert", so it is
 * read out when it appears. `icon` is another icon name ("wifi-off" for no network).
 */
export function MErrorLine({ icon = "triangle-alert", children, ...rest }) {
  return (
    <div {...rest} role="alert" style={ERROR_LINE}>
      <Icon name={icon} size={18} stroke="var(--danger-text)" strokeWidth={1.75} />
      {children}
    </div>
  );
}

/**
 * MField({ label, helper, error, gap: "8"|"6", group, children }): a <label> around its words and one
 * control (MTextInput, MPhoneField, MTextArea, or MInputShell with the page's own input).
 * `helper` is a grey line under the box. `error` turns the box red; given as text it is also
 * written in an MErrorLine right after the label, as a sibling (the page's gap spaces it).
 * gap "6" is the label over the text box of the type dock. `group` is for a row of buttons (the language
 * chips): the words are a caption of the group, so tapping them presses nothing.
 */
export function MField({ label, helper, error, gap = "8", group = false, children }) {
  const style = String(gap) === "6" ? LABEL_6 : LABEL_8;
  const body = (
    <>
      {label}
      <FieldInvalid.Provider value={Boolean(error)}>{children}</FieldInvalid.Provider>
      {helper ? <span style={HELPER}>{helper}</span> : null}
    </>
  );
  const field = group ? (
    <fieldset
      aria-label={typeof label === "string" ? label : undefined}
      style={{ ...style, border: "0", margin: "0", padding: "0", minWidth: "0" }}
    >
      {body}
    </fieldset>
  ) : (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child the caller passes in
    <label style={style}>{body}</label>
  );
  if (typeof error !== "string" || error === "") return field;
  return (
    <>
      {field}
      <MErrorLine>{error}</MErrorLine>
    </>
  );
}

/** MInputShell({ invalid, children }): the 56px bordered box. Red inside an MField with an error. */
export function MInputShell({ invalid, children }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <span data-invalid={bad ? "true" : undefined} style={bad ? SHELL_ERROR : SHELL}>
      {children}
    </span>
  );
}

/**
 * MTextInput({ invalid, ...inputProps }): the 56px box with one text input (type "text" unless
 * given). Everything else (value, onChange with the native event, placeholder, ref) goes to the
 * <input>.
 */
export function MTextInput({ invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <MInputShell invalid={bad}>
      <input type="text" {...props} aria-invalid={bad ? "true" : undefined} style={INPUT} />
    </MInputShell>
  );
}

/**
 * MPhoneField({ value, onChange, invalid, ...inputProps }): "+91", a hairline, then ten digits
 * shown as 5 + 5. `value` is the bare digits; `onChange(digits)` gets at most ten of them.
 */
export function MPhoneField({ value = "", onChange, invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <MInputShell invalid={bad}>
      <span style={PREFIX}>+91</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        {...props}
        value={grouped(value)}
        onChange={(event) => onChange?.(mobileDigits(event.target.value))}
        aria-invalid={bad ? "true" : undefined}
        style={INPUT}
      />
    </MInputShell>
  );
}

/**
 * MTextArea({ invalid, ...textareaProps }): the 3-row text box (98px high). Everything else goes
 * to the <textarea>.
 */
export function MTextArea({ invalid, ...props }) {
  const inField = useContext(FieldInvalid);
  const bad = invalid ?? inField;
  return (
    <textarea
      rows={3}
      {...props}
      aria-invalid={bad ? "true" : undefined}
      style={bad ? TEXTAREA_ERROR : TEXTAREA}
    />
  );
}
