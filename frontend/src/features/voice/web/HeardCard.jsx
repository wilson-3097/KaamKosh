import { ReplyCardShell } from "@/components/ts/w/dark/ReplyParts.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";

// web-voice-states S16: the sentence echoed back while the request runs.
const LABEL = { fontSize: "13px", color: "var(--on-shell-muted)" };
const QUOTE = { fontSize: "15px", lineHeight: "1.5" };
const SAVING = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--primary-dark-text)",
};
const DOT = { width: "8px", height: "8px", borderRadius: "999px" };

/**
 * HeardCard({ heard })
 * "Heard", the sentence in curly quotes (only when the loop has one: a recording has none) and the
 * saving line with its three dots. The card cannot be closed.
 */
export default function HeardCard({ heard }) {
  const t = useT();
  const { lang } = useLang();
  // A string in the loop; the DEV preview (previews.js) holds one sentence per language.
  const sentence = pickLine(lang, heard);
  return (
    <ReplyCardShell
      gap="10px"
      role="status"
      aria-busy="true"
      data-part="heard"
      data-panel-body="thinking"
    >
      {sentence ? (
        <>
          <span style={LABEL}>{t("w.voice.heard")}</span>
          <span style={QUOTE}>{`“${sentence}”`}</span>
        </>
      ) : null}
      <span style={SAVING}>
        <span aria-hidden="true" style={{ ...DOT, background: "var(--primary)" }} />
        <span aria-hidden="true" style={{ ...DOT, background: "var(--primary-mid)" }} />
        <span aria-hidden="true" style={{ ...DOT, background: "var(--primary-light)" }} />
        {t("w.voice.saving")}
      </span>
    </ReplyCardShell>
  );
}
