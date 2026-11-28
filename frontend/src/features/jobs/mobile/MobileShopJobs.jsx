// Placeholder written by F2. U4 replaces this whole file (raju-jobs).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Placeholder of MobileShopJobs. */
export default function MobileShopJobs() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <p data-placeholder="MobileShopJobs">MobileShopJobs</p>
    </MobileShell>
  );
}
