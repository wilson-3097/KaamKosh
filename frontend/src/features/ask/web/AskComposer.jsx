// The light composer under the thread (en-web-imran-ask): the round mic, the question box and the
// Ask button, in the flow right under the thread. Enter and the button send; an empty question
// and a send in flight do nothing.
import { Icon } from "@/components/ts/Icon.jsx";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";

const BOX = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "12px",
  border: "1px solid var(--line)",
  borderRadius: "16px",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
};
// content-box on purpose, as drawn: no flex: none, no text-decoration.
const MIC = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "48px",
  height: "48px",
  borderRadius: "999px",
  border: "0",
  background: "var(--primary)",
  boxShadow: "var(--shadow-primary)",
  cursor: "pointer",
};
const FIELD = { flex: "1", minWidth: "0", display: "flex" };
const INPUT = {
  flex: "1",
  minWidth: "0",
  height: "44px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "15px",
};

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
      <button
        type="button"
        aria-label={recording ? t("w.ask.stop") : t("action.speak")}
        className={recording ? "kk-pulse" : "kk-hover-primary"}
        style={MIC}
        onClick={onMic}
      >
        <Icon name="mic" size={22} stroke="#ffffff" strokeWidth={2} />
      </button>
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
      <WButton variant="primary" size={40} icon="send" type="submit" busy={busy}>
        {t("w.ask.submit")}
      </WButton>
    </form>
  );
}
