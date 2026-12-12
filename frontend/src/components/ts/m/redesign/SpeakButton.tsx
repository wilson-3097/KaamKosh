import { useT } from "@/i18n/index.jsx";
import { useSpeak } from "../../../../features/voice/useSpeak.ts";
import { Icon } from "../../Icon.jsx";

/** A round button that reads `text` aloud; press again to stop. `size` 44 (default) or 40 (inside SectionHead). */
export function SpeakButton({
  text,
  label,
  size = 44,
  dark = false,
}: {
  text: string;
  label: string;
  size?: 40 | 44;
  dark?: boolean;
}) {
  const t = useT();
  const { speaking, toggle } = useSpeak();
  const fg = dark ? "var(--primary-dark-text, #1dc98c)" : "var(--primary)";
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center" }}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={speaking}
        data-speech-control // else VoiceProvider's any-tap-stops-sound clears this line on pointerdown and the click restarts it
        onClick={() => toggle(text)}
        style={{
          position: "relative",
          width: size,
          height: size,
          borderRadius: size / 2,
          display: "grid",
          placeItems: "center",
          flex: "none",
          cursor: "pointer",
          border: `1px solid ${dark ? "var(--line-a-dark)" : "var(--line-a)"}`,
          background: speaking ? fg : dark ? "var(--shell-overlay)" : "var(--card)",
          color: speaking ? (dark ? "#04140d" : "#fff") : fg,
          transition: "background-color 0.2s, color 0.2s",
        }}
      >
        {speaking ? (
          <span
            aria-hidden="true"
            className="kk-ring"
            style={{
              position: "absolute",
              inset: -1,
              borderRadius: size / 2,
              border: `2px solid ${fg}`,
              pointerEvents: "none",
            }}
          />
        ) : null}
        <Icon name="volume-2" size={20} strokeWidth={2} style={undefined} />
      </button>
      <small aria-live="polite" style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
        {speaking ? t("rd.stop", undefined) : t("rd.listen", undefined)}
      </small>
    </span>
  );
}
