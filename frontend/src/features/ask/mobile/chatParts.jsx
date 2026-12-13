// The parts only the phone Ask chat draws (lifted from en-imran-chat): the two
// kinds of bubble, the answer card with its figures or bars, the suggestion chip and the composer.
import { IconButton } from "@/components/ts/r3/index.ts";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { CommunityCard } from "../CommunityCard.tsx";
import { AskReport } from "../report/AskReport.tsx";

const USER = {
  alignSelf: "flex-end",
  maxWidth: "82%",
  padding: "12px 16px",
  borderRadius: "16px 16px 4px 16px",
  background: "var(--primary-soft)",
  fontSize: "17px",
  lineHeight: "1.45",
};

/** What the person asked, on the right. */
export function UserBubble({ children }) {
  return (
    <div data-part="question" style={USER}>
      {children}
    </div>
  );
}

const ERROR = {
  background: "var(--card, var(--surface))",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "4px 16px 16px 16px",
  padding: "14px 16px 16px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  maxWidth: "92%",
  borderLeft: "4px solid var(--verm)",
};
const ANSWER_LINE = { margin: "0", fontSize: "17px", lineHeight: "1.5" };

/**
 * The answer: a small report (report/AskReport.tsx) with its chart, detail rows and follow-up chips; a
 * line-only answer (no result, or one with no rows) is the sentence alone.
 */
export function AnswerCard({ message, onAsk = null, busy = false }) {
  const { lang } = useLang();
  const t = useT();
  const result = message.result;
  const line = pickLine(lang, message.reply) || message.text;
  if (message.community)
    return <CommunityCard community={message.community} line={message.reply} />;
  const rows =
    result?.kind === "table" || result?.kind === "series" ? result.rows.length > 0 : true;
  if (!result || !rows) {
    return (
      <div data-part="answer" data-result="line" style={ERROR}>
        <p style={{ ...ANSWER_LINE, fontWeight: "600", color: "var(--verm)" }}>
          {t("r3.ask.notCaught")}
        </p>
        {line ? <p style={{ ...ANSWER_LINE, color: "var(--muted)" }}>{line}</p> : null}
      </div>
    );
  }
  return <AskReport message={message} onAsk={onAsk} busy={busy} touch />;
}

const COMPOSER = {
  display: "flex",
  gap: "10px",
  alignItems: "center",
  background: "var(--card, var(--surface))",
  border: "1px solid var(--rule, var(--line))",
  borderRadius: "var(--r-pill, 999px)",
  boxShadow: "var(--sh-1, none)",
  padding: "5px 5px 5px 18px",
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
const ROUND = { width: "44px", height: "44px", borderRadius: "50%", flex: "none" };

/**
 * The typing composer: a pill text box (Enter sends), the send icon and the mic icon. `recording`
 * turns the mic into a stop button. It stands in for the voice bar until the box is left empty.
 */
export function Composer({ value, onChange, onSend, onMic, onBlur, recording, inputRef }) {
  const t = useT();
  return (
    <form
      style={COMPOSER}
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <label style={FIELD}>
        <VisuallyHidden>{t("m.ask.label")}</VisuallyHidden>
        <input
          ref={inputRef}
          type="text"
          enterKeyHint="send"
          autoComplete="off"
          // the box is only shown after the person chose to type
          // biome-ignore lint/a11y/noAutofocus: they just tapped the keyboard button
          autoFocus
          value={value}
          placeholder={recording ? t("w.ask.listening") : t("m.ask.placeholder")}
          style={INPUT}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <IconButton
        icon="send"
        type="submit"
        aria-label={t("voice.panel.send")}
        disabled={!value.trim() || recording}
        style={ROUND}
      />
      <IconButton
        icon="mic"
        pri
        aria-label={recording ? t("m.ask.stop") : t("action.speak")}
        className={recording ? "kk-pulse" : undefined}
        style={{
          ...ROUND,
          background: "var(--field)",
          borderColor: "var(--field)",
          color: "var(--field-ink)",
        }}
        onClick={onMic}
        onMouseDown={(event) => event.preventDefault()}
      />
    </form>
  );
}
