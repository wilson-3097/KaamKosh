// The phone start pages' own parts (U1): the step meter, the kind cards, the four OTP boxes, the
// pretend-OTP card and the two error lines with a way out. Lifted from en-signup-name,
// en-signup-kind, en-otp and en-signup-otp.
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { useT } from "@/i18n/index.jsx";

/** "9000000001" is written "+91 90000 00001". */
export function fullNumber(mobile) {
  return `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`;
}

// ---------------------------------------------------------------- StepMeter (en-signup-name)

const METER = { display: "flex", flexDirection: "column", gap: "8px" };
const METER_LABEL = { fontSize: "16px", color: "var(--ink-muted)" };
const METER_BARS = { display: "flex", gap: "6px" };
const SEGMENT_ON = {
  flex: "1",
  height: "6px",
  borderRadius: "999px",
  background: "var(--primary)",
};
const SEGMENT_OFF = {
  flex: "1",
  height: "6px",
  borderRadius: "999px",
  background: "var(--fill-rest)",
};

/** StepMeter({ step }): "Step 1 of 3" over three segments, the first `step` of them filled. */
export function StepMeter({ step, total = 3 }) {
  const t = useT();
  return (
    <div style={METER} data-step={step}>
      <span style={METER_LABEL}>{t("m.start.step", { n: step, total })}</span>
      <div style={METER_BARS}>
        {Array.from({ length: total }, (_, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: three fixed segments
            key={index}
            style={index < step ? SEGMENT_ON : SEGMENT_OFF}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- KindCard (en-signup-kind)

// The unselected card; the selected one differs in border width and colour and in the fill.
const CARD = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "16px",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
  cursor: "pointer",
};
const CARD_SELECTED = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "16px",
  border: "2px solid var(--primary)",
  borderRadius: "12px",
  background: "var(--primary-soft)",
  cursor: "pointer",
};
const CARD_HEAD = { display: "flex", alignItems: "center", gap: "12px" };
const CARD_WORDS = { flex: "1", display: "flex", flexDirection: "column", gap: "2px" };
const CARD_TITLE = { fontSize: "18px", fontWeight: "600", color: "var(--ink)" };
const CARD_HINT = { fontSize: "16px", color: "var(--ink-muted)" };
const DOT = {
  width: "22px",
  height: "22px",
  flex: "none",
  boxSizing: "border-box",
  borderRadius: "999px",
  border: "2px solid var(--line-strong)",
  background: "var(--surface)",
};
const DOT_SELECTED = { ...DOT, border: "7px solid var(--primary)" };
// The artboard has no real radio: this is its own screen-reader-only style (VisuallyHidden) on an input.
const RADIO_HIDDEN = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
};

/** RadioDot({ selected }): the 22px ring; a 7px teal ring when selected. */
export function RadioDot({ selected }) {
  return <span aria-hidden="true" style={selected ? DOT_SELECTED : DOT} />;
}

/**
 * KindCard({ name, value, icon, title, hint, selected, onSelect, children }): one radio card.
 * The head row is a <label> around a screen-reader-only native radio (arrow keys move between
 * the three cards); `children` (the team code field) sit in the same bordered box below it.
 */
export function KindCard({ name, value, icon, title, hint, selected, onSelect, children }) {
  return (
    <div
      data-kind={value}
      data-selected={selected ? "true" : "false"}
      style={selected ? CARD_SELECTED : CARD}
    >
      <label className="kk-field" style={CARD_HEAD}>
        <input
          type="radio"
          name={name}
          value={value}
          checked={selected}
          onChange={() => onSelect(value)}
          style={RADIO_HIDDEN}
        />
        <Icon name={icon} size={24} stroke="var(--ink)" strokeWidth={1.75} />
        <span style={CARD_WORDS}>
          <span style={CARD_TITLE}>{title}</span>
          <span style={CARD_HINT}>{hint}</span>
        </span>
        <RadioDot selected={selected} />
      </label>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- OtpBoxes64 (en-otp)

const BOXES = { display: "flex", gap: "12px" };
const BOX = {
  width: "64px",
  height: "64px",
  boxSizing: "border-box",
  textAlign: "center",
  // Not drawn at rest: the 56px field's border (10.18).
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "26px",
  fontWeight: "600",
  color: "var(--ink)",
};
// en-otp: the same box in error.
const BOX_ERROR = { ...BOX, border: "1px solid var(--danger-solid)" };
const LENGTH = 4;

/**
 * OtpBoxes64({ value, onChange, onComplete, error, autoFocus, disabled }): four 64px boxes with
 * the digits in clear. `value` is the digits so far (a string of at most four); `onChange(next)`
 * gets the new string; `onComplete(next)` is called when a digit made it four long. A digit typed
 * while `error` is set starts a new entry. Typing moves on, Backspace goes back, the arrow keys
 * move, and a pasted number fills the boxes from the one it was pasted into.
 */
export function OtpBoxes64({
  value,
  onChange,
  onComplete,
  error = false,
  autoFocus = false,
  disabled = false,
}) {
  const t = useT();
  const boxes = useRef([]);

  useEffect(() => {
    if (autoFocus) boxes.current[0]?.focus();
  }, [autoFocus]);

  const focusAt = (index) => boxes.current[Math.max(0, Math.min(index, LENGTH - 1))]?.focus();

  const change = (index, raw) => {
    let digits = raw.replace(/\D/g, "");
    if (digits === "") {
      // Emptied (selected and deleted, or cut): that digit goes, the others stay.
      if (index < value.length) onChange(value.slice(0, index) + value.slice(index + 1));
      return;
    }
    if (error) {
      // After a wrong OTP the next digit starts a new entry.
      const typed =
        value[index] && digits.length > 1 && digits[0] === value[index] ? digits.slice(1) : digits;
      const fresh = typed.slice(0, LENGTH);
      onChange(fresh);
      focusAt(fresh.length);
      if (fresh.length === LENGTH) onComplete?.(fresh);
      return;
    }
    const old = value[index];
    // Typed into a box that already has a digit: keep the new one only.
    if (old && digits.length === 2) digits = digits[0] === old ? digits[1] : digits[0];
    const head = value.slice(0, Math.min(index, value.length));
    const tail = digits.length === 1 ? value.slice(head.length + 1) : "";
    const next = (head + digits + tail).slice(0, LENGTH);
    onChange(next);
    focusAt(head.length + digits.length);
    if (next.length === LENGTH) onComplete?.(next);
  };

  const keyDown = (index, event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAt(index + 1);
    } else if (event.key === "Backspace" && index >= value.length && value.length > 0) {
      // An empty box: Backspace takes the digit before it.
      event.preventDefault();
      const next = value.slice(0, -1);
      onChange(next);
      focusAt(next.length);
    }
  };

  return (
    <div style={BOXES}>
      {Array.from({ length: LENGTH }, (_, index) => (
        <input
          // biome-ignore lint/suspicious/noArrayIndexKey: four fixed boxes
          key={index}
          ref={(node) => {
            boxes.current[index] = node;
          }}
          type="tel"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={t("m.start.otpDigit", { n: index + 1 })}
          aria-invalid={error ? "true" : undefined}
          disabled={disabled}
          value={value[index] ?? ""}
          onChange={(event) => change(index, event.target.value)}
          onKeyDown={(event) => keyDown(index, event)}
          onFocus={(event) => event.target.select()}
          style={error ? BOX_ERROR : BOX}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- PretendOtpCard (en-signup-otp)

// The artboard writes the card style and then overrides background and border colour.
const PRETEND = {
  background: "var(--primary-soft)",
  border: "1px solid var(--primary-line)",
  borderRadius: "12px",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
};
const PRETEND_TOP = { display: "flex", alignItems: "center", justifyContent: "space-between" };
const PRETEND_DIGITS = {
  fontSize: "40px",
  fontWeight: "600",
  letterSpacing: "0.2em",
  fontVariantNumeric: "tabular-nums",
};
const PARAGRAPH = {
  margin: "0",
  fontSize: "16px",
  lineHeight: "1.5",
  color: "var(--ink-muted)",
};

/** PretendOtpCard({ otp }): the OTP the sign-up call answered, with the warning badge. */
export function PretendOtpCard({ otp }) {
  const t = useT();
  return (
    <div style={PRETEND}>
      <div style={PRETEND_TOP}>
        <span style={PRETEND_DIGITS}>{otp}</span>
        <MBadge tone="warning" icon="triangle-alert">
          {t("m.start.pretend")}
        </MBadge>
      </div>
      <p style={PARAGRAPH}>{t("m.start.noSms")}</p>
    </div>
  );
}

/** The page's paragraph under a title (en-otp "For +91 ..."). */
export function StartParagraph({ children }) {
  return <p style={PARAGRAPH}>{children}</p>;
}

// ---------------------------------------------------------------- error lines with a way out

// Undrawn (10.18): the link under an error line, in the colour and weight of the login prompt's link.
const WAY_OUT = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  minHeight: "48px",
  margin: "-8px 0 -4px 0",
  color: "var(--primary-text)",
  fontSize: "16px",
  fontWeight: "600",
};

/** The number already has an account: the red line and the way to the login with the number in. */
export function TakenLine({ mobile }) {
  const t = useT();
  return (
    <>
      <MErrorLine>{t("start.taken")}</MErrorLine>
      <Link to="/login" state={{ mobile }} style={WAY_OUT}>
        {t("start.login")}
      </Link>
    </>
  );
}

/** The sign-up OTP is too old: the red line and the way back to step 1 with name and number in. */
export function ExpiredLine({ name, mobile }) {
  const t = useT();
  return (
    <>
      <MErrorLine>{t("start.otpExpired")}</MErrorLine>
      <Link to="/signup" state={{ name, mobile }} style={WAY_OUT}>
        {t("start.startAgain")}
      </Link>
    </>
  );
}
