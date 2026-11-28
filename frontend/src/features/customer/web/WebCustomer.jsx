// Placeholder written by F2. U8 replaces this whole file (web-imran-customer).
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** Placeholder of WebCustomer. */
export default function WebCustomer() {
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <p data-placeholder="WebCustomer">WebCustomer</p>
        </WMain>
        <WSide>
          <VoicePanel screen="job" />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
