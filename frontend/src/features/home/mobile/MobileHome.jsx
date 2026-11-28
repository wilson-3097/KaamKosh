// Placeholder written by F2. U5 replaces this whole file (meena-home).
import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "20px", gap: "14px" };

/** Placeholder of MobileHome. */
export default function MobileHome() {
  return (
    <MobileShell body={BODY} footer={<VoiceDock screen="home" />}>
      <p data-placeholder="MobileHome">MobileHome</p>
    </MobileShell>
  );
}
