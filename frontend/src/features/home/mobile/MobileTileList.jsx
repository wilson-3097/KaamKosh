// Placeholder written by F2. U5 replaces this whole file (meena-overdue).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "12px" };

/** Placeholder of MobileTileList. */
export default function MobileTileList() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="home" />}>
      <p data-placeholder="MobileTileList">MobileTileList</p>
    </MobileShell>
  );
}
