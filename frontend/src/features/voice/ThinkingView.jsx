import { ThinkingRing } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { TITLE_ID } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/** The sentence is with the API (B3, W8): the turning ring, the title, and the sentence heard. */
export function ThinkingView() {
  const { heard } = useVoice();
  const t = useT();
  return (
    <>
      <div className="flex items-center gap-[12px]" role="status">
        <ThinkingRing size={48} />
        <h2 id={TITLE_ID} className="m-0 flex-1 text-heading font-semibold">
          {t("voice.thinking")}
        </h2>
      </div>
      {heard ? <p className="m-0 mt-[16px] text-body text-ink-2">{heard}</p> : null}
    </>
  );
}
