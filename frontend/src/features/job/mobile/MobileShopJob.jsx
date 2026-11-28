// Placeholder written by F2. U4 replaces this whole file (raju-job141, meena-job137).
import { useParams } from "react-router-dom";
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Placeholder of MobileShopJob. */
export default function MobileShopJob() {
  const { id } = useParams();
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="job" jobId={Number(id)} />}>
      <p data-placeholder="MobileShopJob">MobileShopJob</p>
    </MobileShell>
  );
}
