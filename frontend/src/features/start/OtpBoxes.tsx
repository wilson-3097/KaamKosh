import { type CSSProperties, useEffect, useRef } from "react";
import { buzz } from "@/lib/haptic.ts";

export interface OtpBoxesProps {
  /** The digits so far (at most `length`). */
  value: string;
  onChange: (next: string) => void;
  /** Called with the digits when a digit made the entry `length` long. */
  onComplete?: (digits: string) => void;
  length?: number;
  /** After a wrong code: red boxes, and the next digit starts a new entry. */
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Accessible name of box `n` (1-based). */
  label: (n: number) => string;
}

const ROW: CSSProperties = { display: "flex", gap: "8px" };
const BOX: CSSProperties = {
  flex: "1 1 0",
  minWidth: "0",
  maxWidth: "56px",
  height: "56px",
  boxSizing: "border-box",
  textAlign: "center",
  padding: "0",
  border: "1px solid var(--line-strong)",
  borderRadius: "12px",
  background: "var(--card)",
  fontFamily: "inherit",
  fontSize: "24px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  color: "var(--ink)",
};
const BOX_INVALID: CSSProperties = { ...BOX, border: "2px solid var(--danger-solid)" };

/**
 * One box per digit. Typing moves on, Backspace goes back, arrows move, and a paste or an SMS
 * autofill of several digits fills the boxes from the one it landed in. The first box carries
 * autocomplete="one-time-code", so the browser can offer the code (WebOTP lives in the card).
 */
export function OtpBoxes({
  value,
  onChange,
  onComplete,
  length = 6,
  invalid = false,
  disabled = false,
  autoFocus = false,
  label,
}: OtpBoxesProps) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocus) boxes.current[0]?.focus();
  }, [autoFocus]);
  // A wrong code: buzz, and the parent has cleared the boxes, so start again from the first one.
  useEffect(() => {
    if (!invalid) return;
    buzz([30, 40, 30]);
    boxes.current[0]?.focus();
  }, [invalid]);

  const focusAt = (i: number) => boxes.current[Math.max(0, Math.min(i, length - 1))]?.focus();
  const put = (next: string, focus: number) => {
    onChange(next);
    focusAt(focus);
    if (next.length === length) onComplete?.(next);
  };

  const change = (i: number, raw: string) => {
    let digits = raw.replace(/\D/g, "");
    if (digits === "") {
      if (i < value.length) onChange(value.slice(0, i) + value.slice(i + 1));
      return;
    }
    if (invalid) {
      const typed =
        value[i] && digits.length > 1 && digits[0] === value[i] ? digits.slice(1) : digits;
      const fresh = typed.slice(0, length);
      put(fresh, fresh.length);
      return;
    }
    const old = value[i];
    // Typed into a box that already has a digit: keep the new one only.
    if (old && digits.length === 2) digits = digits[0] === old ? digits[1] : digits[0];
    const head = value.slice(0, Math.min(i, value.length));
    const tail = digits.length === 1 ? value.slice(head.length + 1) : "";
    put((head + digits + tail).slice(0, length), head.length + digits.length);
  };

  const keyDown = (i: number, event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt(i - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAt(i + 1);
    } else if (event.key === "Backspace" && i >= value.length && value.length > 0) {
      event.preventDefault();
      const next = value.slice(0, -1);
      onChange(next);
      focusAt(next.length);
    }
  };

  return (
    <div style={ROW} className={invalid ? "kk-shake" : undefined}>
      {Array.from({ length }, (_, i) => (
        <input
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed boxes
          key={i}
          ref={(node) => {
            boxes.current[i] = node;
          }}
          type="tel"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={label(i + 1)}
          aria-invalid={invalid ? "true" : undefined}
          disabled={disabled}
          value={value[i] ?? ""}
          onChange={(event) => change(i, event.target.value)}
          onKeyDown={(event) => keyDown(i, event)}
          onFocus={(event) => event.target.select()}
          style={invalid ? BOX_INVALID : BOX}
        />
      ))}
    </div>
  );
}
