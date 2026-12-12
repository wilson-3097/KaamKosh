import { SpeakButton } from "./SpeakButton.tsx";

/** A section title on the left, an optional read-aloud button on the right. */
export function SectionHead({
  title,
  speakText,
  speakLabel,
}: {
  title: string;
  speakText?: string;
  speakLabel?: string;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{title}</h2>
      {speakText ? <SpeakButton text={speakText} label={speakLabel ?? title} size={40} /> : null}
    </div>
  );
}
