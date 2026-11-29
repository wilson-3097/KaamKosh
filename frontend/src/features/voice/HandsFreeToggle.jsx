// The Hands-free switch of the voice area, on the phone dock (light) and the web panel (dark): on, the app
// listens for "Hey KaamKosh" and takes the next sentence with no tap. Draws nothing where the voice context
// has no hands-free (a screen without a voice loop).
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const TONES = {
  light: { ink: "var(--ink)", muted: "var(--ink-muted)", off: "var(--line-strong)" },
  dark: { ink: "var(--on-shell)", muted: "var(--on-shell-muted)", off: "#4a4a4a" },
};
const ROW = { display: "flex", alignItems: "center", gap: "12px", minHeight: "40px" };
const TRACK = {
  position: "relative",
  flex: "none",
  width: "40px",
  height: "24px",
  borderRadius: "999px",
  border: "0",
  padding: "0",
  cursor: "pointer",
};
const KNOB = {
  position: "absolute",
  top: "3px",
  width: "18px",
  height: "18px",
  borderRadius: "999px",
  background: "#ffffff",
  transition: "left 0.15s",
};
const DOT = { flex: "none", width: "8px", height: "8px", borderRadius: "999px" };

/** The words under the switch: what it hears now, or why it is not available. */
function statusKey(hf) {
  if (!hf.available) return hf.reason === "blocked" ? "voice.hf.blocked" : "voice.hf.unsupported";
  if (hf.error === "denied") return "voice.hf.denied";
  if (hf.error) return "voice.hf.failed";
  if (!hf.on) return "voice.hf.hint";
  if (hf.mode === "cancel") return "voice.hf.cancel";
  if (hf.mode === "wake") return hf.listening ? "voice.hf.listening" : "voice.hf.starting";
  return "voice.hf.busy";
}

/** Props: `tone` "light" | "dark". */
export default function HandsFreeToggle({ tone = "light" }) {
  const t = useT();
  const hf = useVoice().handsFree;
  if (!hf) return null;
  const c = TONES[tone];
  const live = hf.on && hf.available && hf.mode === "wake" && hf.listening;
  return (
    <div style={ROW} data-hands-free="">
      <button
        type="button"
        role="switch"
        aria-checked={hf.on && hf.available}
        aria-label={t("voice.hf.label")}
        disabled={!hf.available}
        onClick={() => hf.set(!hf.on)}
        style={{
          ...TRACK,
          background: hf.on && hf.available ? "var(--primary)" : c.off,
          opacity: hf.available ? 1 : 0.5,
          cursor: hf.available ? "pointer" : "not-allowed",
        }}
      >
        <span style={{ ...KNOB, left: hf.on && hf.available ? "19px" : "3px" }} />
      </button>
      <div style={{ display: "flex", flexDirection: "column", minWidth: "0", lineHeight: "1.25" }}>
        <span style={{ fontSize: "15px", fontWeight: "600", color: c.ink }}>
          {t("voice.hf.label")}
          {live ? (
            <span
              className="kk-pulse"
              aria-hidden="true"
              style={{
                ...DOT,
                background: "var(--primary)",
                display: "inline-block",
                marginLeft: "8px",
              }}
            />
          ) : null}
        </span>
        {hf.on && hf.error === "denied" ? (
          // The browser needs a tap before it opens the microphone.
          <button
            type="button"
            className="kk-btn-reset"
            onClick={() => hf.set(true)}
            style={{ fontSize: "14px", color: "var(--primary)", textAlign: "left", padding: "0" }}
          >
            {t(statusKey(hf))}
          </button>
        ) : (
          <span role="status" style={{ fontSize: "14px", color: c.muted }}>
            {t(statusKey(hf))}
          </span>
        )}
        {live && hf.heard ? (
          <span style={{ fontSize: "12px", color: c.muted, opacity: 0.8 }}>
            {t("voice.hf.heard", { text: hf.heard })}
          </span>
        ) : null}
      </div>
    </div>
  );
}
