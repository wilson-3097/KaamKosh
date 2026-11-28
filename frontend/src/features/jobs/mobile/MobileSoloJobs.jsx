// Placeholder written by F2. U3 replaces this whole file (imran-jobs, empty-jobs).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Placeholder of MobileSoloJobs. */
export default function MobileSoloJobs() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <p data-placeholder="MobileSoloJobs">MobileSoloJobs</p>
    </MobileShell>
  );
}
