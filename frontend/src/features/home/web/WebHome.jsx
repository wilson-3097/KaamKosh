// Placeholder written by F2. U10 replaces this whole file (web-meena-home, web-meena-cost).
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** Placeholder of WebHome. */
export default function WebHome() {
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <p data-placeholder="WebHome">WebHome</p>
        </WMain>
        <WSide>
          <VoicePanel screen="home" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
