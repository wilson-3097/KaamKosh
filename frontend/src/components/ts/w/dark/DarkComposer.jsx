// The one-line composer of the dark panel. Lifted from en-web-voice-states (voice panel) and
// en-web-imran-hisaab (Ask panel): a 52px dark label holding the hidden name, the input and the
// 40px send button.
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { SendButton40 } from "./DarkButton.jsx";

const FIELD = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  height: "52px",
  padding: "0 6px 0 14px",
  boxSizing: "border-box",
  borderRadius: "var(--r-card-inner)",
  background: "var(--shell-overlay)",
  border: "1px solid var(--line-a-dark)",
  boxShadow: "inset 0 1px 0 var(--line-a-dark)",
};
const INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  background: "transparent",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "14px",
};

/**
 * DarkComposer({ value, onChange, onSubmit, placeholder, label, sendLabel, inputRef, busy = false })
 * value / onChange(nextText): controlled text. onSubmit(text): called with the trimmed text by
 * Enter (not Shift+Enter, not during IME composition) and by the send button; never with an empty
 * text and never while `busy`. label: the hidden name of the field ("Sentence"); sendLabel: the
 * send button's aria-label ("Send"). While `busy` the send button is disabled; the input stays
 * editable.
 */
export function DarkComposer({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  sendLabel,
  inputRef,
  busy = false,
}) {
  const send = () => {
    const text = (value ?? "").trim();
    if (!text || busy) return;
    onSubmit?.(text);
  };
  return (
    <label className="kk-field" style={FIELD}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <input
        ref={inputRef}
        className="dk"
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          send();
        }}
        style={INPUT}
      />
      <SendButton40 label={sendLabel} disabled={busy} busy={busy} onClick={send} />
    </label>
  );
}
