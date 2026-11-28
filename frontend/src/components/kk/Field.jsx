import { TriangleAlert } from "lucide-react";
import { useId, useRef } from "react";
import { useT } from "@/i18n/index.jsx";
import { cn } from "./cn.js";

/** The small grey label above a field. */
export function FieldLabel({ htmlFor, id, className, children }) {
  return (
    <label
      id={id}
      htmlFor={htmlFor}
      className={cn("px-1 text-small font-semibold text-ink-2", className)}
    >
      {children}
    </label>
  );
}

function Group({ id, labelId, label, hint, children }) {
  if (!label && !hint) return children;
  return (
    <div className="flex flex-col gap-2">
      {label ? (
        <FieldLabel id={labelId} htmlFor={id}>
          {label}
        </FieldLabel>
      ) : null}
      {children}
      {hint ? <div className="px-1 text-small text-ink-2">{hint}</div> : null}
    </div>
  );
}

/**
 * A text input: 56px, radius 14, 1.5px border that turns ink on focus.
 * `big` is the 60px form field with 22px bold text (a name). `label` and `hint` wrap it in a group.
 * `labelId` lands on the label, so a dialog around the field can be named by it.
 * Everything else (value, onChange with the native event, placeholder…) goes to the <input>.
 */
export function Field({ label, labelId, hint, big = false, id, className, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Group id={fieldId} labelId={labelId} label={label} hint={hint}>
      <input
        id={fieldId}
        type="text"
        className={cn(
          "box-border w-full min-w-0 rounded-card border-[1.5px] border-line-strong bg-surface px-4",
          "text-ink outline-none focus:border-ink",
          big ? "h-[60px] text-heading font-semibold" : "h-[56px] text-body",
          className,
        )}
        {...props}
      />
    </Group>
  );
}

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
 * The mobile number field: 60px, "+91", a hairline, then ten digits shown as 5 + 5.
 * `value` is the bare digits; `onChange(digits)` gets at most ten of them.
 */
export function PhoneField({ value = "", onChange, label, hint, id, className, ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Group id={fieldId} label={label} hint={hint}>
      <div
        className={cn(
          "flex h-[60px] items-center gap-3 rounded-card border-[1.5px] border-line-strong",
          "bg-surface px-4 focus-within:border-ink",
          className,
        )}
      >
        <span className="text-heading text-ink-2">+91</span>
        <span aria-hidden="true" className="h-7 w-px bg-line" />
        <input
          id={fieldId}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={grouped(value)}
          onChange={(event) => onChange?.(mobileDigits(event.target.value))}
          className="tabular min-w-0 flex-1 self-stretch border-0 bg-transparent text-heading font-semibold text-ink outline-none"
          {...props}
        />
      </div>
    </Group>
  );
}

/**
 * The OTP boxes: `length` (4) masked 64px boxes. `value` is the digits so far, `onChange(digits)`
 * gets the new string, `onComplete(digits)` fires when the last box is filled.
 * `error` turns the boxes red; given as text it is also written under them with a warning icon.
 */
export function OtpBoxes({
  value = "",
  onChange,
  onComplete,
  length = 4,
  error,
  autoFocus,
  label,
  className,
}) {
  const t = useT();
  const boxes = useRef([]);
  // The newest digits, readable before the parent has drawn them again.
  const latest = useRef(value);
  latest.current = value;
  const name = label ?? t("parts.otp");

  const focusBox = (index) => {
    const box = boxes.current[Math.max(0, Math.min(length - 1, index))];
    box?.focus();
  };

  const commit = (next) => {
    const clean = next.replace(/\D/g, "").slice(0, length);
    const before = latest.current;
    latest.current = clean;
    onChange?.(clean);
    if (clean.length === length && clean !== before) onComplete?.(clean);
    return clean;
  };

  const onInput = (index, event) => {
    const typed = event.target.value.replace(/\D/g, "");
    // Read the newest digits, not the drawn ones: fast typing outruns the next draw.
    const current = latest.current;
    // After a wrong code the next digit starts a new entry, so the old digits are not sent again.
    if (error && current.length === length && typed !== "") {
      // The box still holds its old digit in front of what was just typed or pasted.
      const fresh = typed.length > 1 && current[index] === typed[0] ? typed.slice(1) : typed;
      focusBox(commit(fresh).length);
      return;
    }
    const at = Math.min(index, current.length);
    if (typed === "") {
      commit(current.slice(0, at));
      return;
    }
    const filled = at < current.length;
    const next =
      typed.length === 1 || filled
        ? current.slice(0, at) + typed.slice(-1) + current.slice(at + 1)
        : current.slice(0, at) + typed;
    const clean = commit(next);
    focusBox(typed.length === 1 || filled ? at + 1 : clean.length);
  };

  const onKeyDown = (index, event) => {
    if (event.key === "Backspace" && !latest.current[index] && index > 0) {
      event.preventDefault();
      commit(latest.current.slice(0, index - 1));
      focusBox(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(Math.min(index + 1, value.length));
    }
  };

  const onPaste = (event) => {
    const pasted = event.clipboardData?.getData("text")?.replace(/\D/g, "") ?? "";
    if (!pasted) return;
    event.preventDefault();
    focusBox(commit(pasted).length);
  };

  return (
    <div className={className}>
      <fieldset className="m-0 flex min-w-0 items-center gap-3 border-0 p-0" aria-label={name}>
        {Array.from({ length }, (_, index) => (
          <input
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed boxes that never reorder
            key={index}
            ref={(node) => {
              boxes.current[index] = node;
            }}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`${name} ${index + 1}`}
            aria-invalid={error ? true : undefined}
            // biome-ignore lint/a11y/noAutofocus: the OTP screen has one job, so the first box takes focus
            autoFocus={autoFocus && index === 0}
            value={value[index] ?? ""}
            onChange={(event) => onInput(index, event)}
            onKeyDown={(event) => onKeyDown(index, event)}
            onPaste={onPaste}
            onFocus={(event) => {
              if (index > latest.current.length) focusBox(latest.current.length);
              else event.target.select();
            }}
            className={cn(
              "box-border size-[64px] rounded-card border-[1.5px] p-0 text-center text-title outline-none",
              error
                ? "border-late bg-late-tint text-late"
                : "border-line-strong bg-surface text-ink focus:border-2 focus:border-ink",
            )}
          />
        ))}
      </fieldset>
      {typeof error === "string" && error ? (
        <div
          role="alert"
          className="mt-3 flex items-center gap-1.5 text-small font-semibold text-late"
        >
          <TriangleAlert aria-hidden="true" size={18} className="flex-none" />
          {error}
        </div>
      ) : null}
    </div>
  );
}
