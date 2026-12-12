import { useT } from "@/i18n/index.jsx";
import { useSpeak } from "../../../../features/voice/useSpeak.ts";
import { Icon } from "../../Icon.jsx";

/** A round button that reads `text` aloud; press again to stop. `size` 44 (default) or 40 (inside SectionHead). */
export function SpeakButton({
  text,
  label,
  size = 44,
  dark = false,
  compact = false,
  quiet = false,
  ink = false,
}: {
  text: string;
  label: string;
  size?: 40 | 44 | 48;
  dark?: boolean;
  /** Toolbar form: 40px drawn circle inside a 48px tap area, no caption under it. */
  compact?: boolean;
  /** No "Listen" caption under the button (the phone mockup draws a bare 48px circle). */
  quiet?: boolean;
  /** Ink-coloured glyph instead of green (the Jobs toolbar). */
  ink?: boolean;
}) {
  const t = useT();
  const { speaking, toggle } = useSpeak();
  const ring = compact ? 40 : size;
  const fg = dark ? "var(--primary-dark-text, #1dc98c)" : ink ? "var(--ink)" : "var(--primary)";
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
          width: compact ? 48 : size,
          height: compact ? 48 : size,
          borderRadius: size / 2,
          display: "grid",
          placeItems: "center",
          flex: "none",
          cursor: "pointer",
          border: compact ? 0 : `1px solid ${dark ? "var(--line-a-dark)" : "var(--line-a)"}`,
          padding: 0,
          background: compact
            ? "transparent"
            : speaking
              ? fg
              : dark
                ? "var(--shell-overlay)"
                : "var(--card)",
          color: speaking ? (dark ? "#04140d" : "#fff") : fg,
          transition: "background-color 0.2s, color 0.2s",
        }}
      >
        {compact ? (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              width: ring,
              height: ring,
              borderRadius: ring / 2,
              border: "1px solid var(--line-a)",
              background: speaking ? fg : "var(--card)",
              color: speaking ? "#fff" : fg,
              transition: "background-color 0.2s, color 0.2s",
              pointerEvents: "none",
            }}
          />
        ) : null}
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
        <span style={{ position: "relative", display: "grid" }}>
          <Icon name="volume-2" size={20} strokeWidth={2} style={undefined} />
        </span>
      </button>
      {compact || quiet ? null : (
        <small aria-live="polite" style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>
          {speaking ? t("rd.stop", undefined) : t("rd.listen", undefined)}
        </small>
      )}
    </span>
  );
}
