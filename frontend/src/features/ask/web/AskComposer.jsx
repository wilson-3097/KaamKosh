// The light composer under the thread (en-web-imran-ask): the question box, the send icon and the
// mic icon, in the flow right under the thread. Enter and the button send; an empty question
// and a send in flight do nothing.

import { IconButton } from "@/components/ts/r3/index.ts";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { useT } from "@/i18n/index.jsx";

const BOX = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "6px 6px 6px 20px",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "var(--r-pill, 999px)",
  background: "var(--card, var(--surface))",
  boxShadow: "var(--sh-1, var(--shadow-xs))",
};
const FIELD = { flex: "1", minWidth: "0", display: "flex" };
const INPUT = {
  flex: "1",
  minWidth: "0",
  height: "44px",
  border: "0",
  background: "none",
  fontFamily: "inherit",
  fontSize: "16px",
};
// round buttons: the send is the quiet one, the mic is the field green (it is the main way to ask)
const ROUND = { width: "44px", height: "44px", borderRadius: "50%" };

/**
 * AskComposer({ value, onChange, onSubmit, onMic, recording, busy, inputRef })
 * onChange(text); onSubmit() sends `value`; onMic() starts or stops a recording; `recording`
 * turns the mic into a stop button; `busy` (a send in flight) disables Ask.
 */
export default function AskComposer({
  value,
  onChange,
  onSubmit,
  onMic,
  recording,
  busy,
  inputRef,
}) {
  const t = useT();
  return (
    <form
      noValidate
      style={BOX}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit();
      }}
    >
      <label className="kk-field" style={FIELD}>
        <VisuallyHidden>{t("w.ask.question")}</VisuallyHidden>
        <input
          ref={inputRef}
          type="text"
          autoComplete="off"
          value={value}
          placeholder={recording ? t("w.ask.listening") : t("w.ask.placeholder")}
          style={INPUT}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <IconButton
        icon="send"
        type="submit"
        aria-label={t("w.ask.submit")}
        aria-busy={busy || undefined}
        style={ROUND}
      />
      <IconButton
        icon="mic"
        pri
        aria-label={recording ? t("w.ask.stop") : t("action.speak")}
        className={recording ? "kk-pulse" : undefined}
        style={{
          ...ROUND,
          background: "var(--field)",
          borderColor: "var(--field)",
          color: "var(--field-ink)",
        }}
        onClick={onMic}
      />
    </form>
  );
}
