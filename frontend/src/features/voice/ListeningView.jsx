import { Button, HintMarks, StopSquare, Waveform } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";
import { TITLE_ID } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/** The mic is open (B2, W7): red dot, title, time left, the live waveform, three hints, Stop. */
export function ListeningView() {
  const { secondsLeft, levels, stopListening } = useVoice();
  const t = useT();
  return (
    <>
      <div className="flex items-center gap-[10px]">
        <span aria-hidden="true" className="size-[10px] flex-none rounded-full bg-rec" />
        <h2 id={TITLE_ID} className="m-0 flex-1 text-heading font-semibold">
          {t("voice.listening")}
        </h2>
        <div role="timer" className="tabular text-heading text-ink-2">
          {countdown(secondsLeft)}
        </div>
      </div>
      <Waveform levels={levels} className="mt-[20px]" />
      <HintMarks className="mt-[20px]" />
      <div className="mt-[24px]">
        <Button variant="voice" size="pill" icon={StopSquare} full onClick={stopListening}>
          {t("action.stop")}
        </Button>
      </div>
    </>
  );
}
