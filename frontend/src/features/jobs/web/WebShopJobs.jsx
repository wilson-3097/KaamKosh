// Placeholder written by F2. U9 replaces this whole file (web-raju-jobs, web-meena-board, web-meena-late).
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** Placeholder of WebShopJobs. */
export default function WebShopJobs() {
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <p data-placeholder="WebShopJobs">WebShopJobs</p>
        </WMain>
        <WSide>
          <VoicePanel screen="jobs" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
