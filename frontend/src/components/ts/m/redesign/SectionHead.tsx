import { SpeakButton } from "./SpeakButton.tsx";

/** A section title on the left, an optional read-aloud button on the right. `quiet`: the mockup's bare 48px circle, no caption, tighter margins. */
export function SectionHead({
  title,
  speakText,
  speakLabel,
  quiet = false,
}: {
  title: string;
  speakText?: string;
  speakLabel?: string;
  quiet?: boolean;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <h2 style={{ margin: quiet ? "14px 0 8px" : 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>
      {speakText ? (
        <SpeakButton
          text={speakText}
          label={speakLabel ?? title}
          size={quiet ? 48 : 40}
          quiet={quiet}
        />
      ) : null}
    </div>
  );
}
