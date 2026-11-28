// Placeholder written by F2. U8 replaces this whole file (web-imran-jobs, web-empty).
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** Placeholder of WebSoloJobs. */
export default function WebSoloJobs() {
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <p data-placeholder="WebSoloJobs">WebSoloJobs</p>
        </WMain>
        <WSide>
          <VoicePanel screen="jobs" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
