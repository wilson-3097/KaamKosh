import { Icon } from "@/components/ts/Icon.jsx";
import { TITLE_ID } from "@/features/voice/shared.js";
import { useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";

// en-listening: no waveform on the phone, a timer, a track and a big stop button.
const BODY = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "16px",
  padding: "8px 0 4px",
};
const TITLE_ROW = { display: "flex", alignItems: "center", gap: "10px" };
const DOT = {
  width: "12px",
  height: "12px",
  borderRadius: "999px",
  background: "var(--danger-solid)",
};
const TITLE = { fontSize: "22px", fontWeight: "600" };
const TIMER = {
  fontSize: "36px",
  lineHeight: "40px",
  fontWeight: "600",
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
};
const TRACK_BOX = { width: "100%", display: "flex", flexDirection: "column", gap: "6px" };
const TRACK = {
  height: "8px",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
  overflow: "hidden",
};
const CAPTION = { alignSelf: "center", fontSize: "16px", color: "var(--ink-muted)" };
const STOP = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "96px",
  height: "96px",
  borderRadius: "999px",
  background: "var(--primary)",
  boxShadow: "0 0 0 10px var(--primary-soft), var(--shadow-primary)",
  border: "0",
  padding: "0",
};
const HINT = { fontSize: "17px", fontWeight: "500" };

/** The inside of the sheet while the mic is open. Props: secondsLeft (30 down to 0), onStop(). */
export default function ListeningSheet({ secondsLeft, onStop }) {
  const t = useT();
  const left = Math.max(0, Math.min(30, secondsLeft));
  return (
    <div style={BODY}>
      <div style={TITLE_ROW}>
        <span className="kk-rec" style={DOT} />
        <span id={TITLE_ID} style={TITLE}>
          {t("m.voice.listening")}
        </span>
      </div>
      <span style={TIMER}>{countdown(left)}</span>
      <div style={TRACK_BOX}>
        <div
          style={TRACK}
          role="progressbar"
          aria-label={t("m.voice.listening")}
          aria-valuemin={0}
          aria-valuemax={30}
          aria-valuenow={Math.ceil(left)}
          aria-valuetext={t("m.voice.listening.left", { n: Math.ceil(left) })}
        >
          <div
            className="kk-progress"
            style={{
              width: `${(left / 30) * 100}%`,
              height: "100%",
              borderRadius: "999px",
              background: "var(--primary)",
            }}
          />
        </div>
        <span style={CAPTION}>{t("m.voice.listening.left", { n: Math.ceil(left) })}</span>
      </div>
      <button
        type="button"
        className="kk-btn-reset"
        aria-label={t("m.voice.listening.stop")}
        style={STOP}
        onClick={onStop}
      >
        <Icon name="square" size={36} stroke="#ffffff" strokeWidth={2} />
      </button>
      <span style={HINT}>{t("m.voice.listening.hint")}</span>
    </div>
  );
}
