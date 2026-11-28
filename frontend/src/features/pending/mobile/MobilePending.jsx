// Placeholder written by F2. U3 replaces this whole file (imran-pending).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Placeholder of MobilePending. */
export default function MobilePending() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="jobs" />}>
      <p data-placeholder="MobilePending">MobilePending</p>
    </MobileShell>
  );
}
