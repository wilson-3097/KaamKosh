// One way for the web job screens to write: run the call, refresh every read, show the reply (with its Undo) in the voice
// panel. It rejects with the words to draw under the control: the server's own refusal, or "try again" / "no network".
import { useQueryClient } from "@tanstack/react-query";
import { refresh } from "@/data/mutations.js";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";

/** useJobWrite(): returns `write(call)`, where `call` is () => Promise<SayResponse>. */
export function useJobWrite() {
  const t = useT();
  const { lang } = useLang();
  const voice = useVoice();
  const client = useQueryClient();
  return async (call) => {
    let response;
    try {
      response = await call();
    } catch (error) {
      throw new Error(failedWords(error, t));
    }
    if (response?.refused) {
      throw new Error(pickLine(lang, response.refused.text) || t("gap.pw.editFailed"));
    }
    refresh(client);
    voice.present?.(response);
    return response;
  };
}
