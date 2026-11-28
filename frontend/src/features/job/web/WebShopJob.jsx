// Placeholder written by F2. U9 replaces this whole file (web-raju-job141).
import { useParams } from "react-router-dom";
import { WColumns, WMain, WSide } from "@/components/ts/w/WPage.jsx";
import VoicePanel from "@/features/voice/web/VoicePanel.jsx";
import WebShell from "@/layouts/WebShell.jsx";

/** Placeholder of WebShopJob. */
export default function WebShopJob() {
  const { id } = useParams();
  return (
    <WebShell>
      <WColumns>
        <WMain>
          <p data-placeholder="WebShopJob">WebShopJob</p>
        </WMain>
        <WSide>
          <VoicePanel screen="job" jobId={Number(id)} />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
