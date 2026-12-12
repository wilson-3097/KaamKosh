import { useT } from "@/i18n/index.jsx";

// Where a read-back could not be heard: one status line and the button that says it again.
// `readback` is the provider's { state, reason, line, retry }. It draws nothing while all is well.
const SHOWN = new Set(["blocked", "failed", "timed_out"]);
const ROW = { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13 };
const BUTTON = {
  minHeight: 36,
  padding: "0 14px",
  borderRadius: 999,
  border: "1px solid currentColor",
  background: "transparent",
  color: "inherit",
  font: "inherit",
  fontWeight: 600,
  cursor: "pointer",
};

/** The words of a state: "Tap to hear", "Could not read it aloud. Try again", ... or null when nothing is wrong. */
export function readbackWords(readback) {
  if (!readback || !SHOWN.has(readback.state)) return null;
  if (readback.state === "blocked") return "voice.readback.blocked";
  if (readback.state === "timed_out") return "voice.readback.timedOut";
  return readback.reason === "auth" ? "voice.readback.auth" : "voice.readback.failed";
}

export default function ReadbackStatus({ readback, style = undefined }) {
  const t = useT();
  const key = readbackWords(readback);
  if (!key) return null;
  const signIn = readback.reason === "auth";
  return (
    <div
      role="status"
      data-readback-state={readback.state}
      data-readback-reason={readback.reason ?? undefined}
      style={{ ...ROW, ...style }}
    >
      <span>{t(key)}</span>
      {signIn ? null : (
        <button
          type="button"
          data-speech-control
          data-readback-retry
          style={BUTTON}
          onClick={() => readback.retry?.()}
        >
          {t(readback.state === "blocked" ? "voice.readback.play" : "voice.readback.retry")}
        </button>
      )}
    </div>
  );
}
