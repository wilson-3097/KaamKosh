import { Mic } from "lucide-react";
import { Button, SheetActions, SheetHead } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { TITLE_ID } from "./shared.js";
import { useVoice } from "./VoiceProvider.jsx";

/** Before the browser asks for the mic (E4): why it is needed, and one button that opens it. */
export function MicPermissionView() {
  const { allowMic } = useVoice();
  const t = useT();
  return (
    <>
      <SheetHead badge="mic" line={t("voice.micWhy")} id={TITLE_ID} />
      <SheetActions>
        <Button variant="voice" icon={Mic} onClick={allowMic}>
          {t("action.allowMic")}
        </Button>
      </SheetActions>
    </>
  );
}
