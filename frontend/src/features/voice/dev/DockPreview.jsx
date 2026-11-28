import VoiceDock from "@/features/voice/mobile/VoiceDock.jsx";
import { VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { useSession } from "@/session/index.jsx";

/**
 * DEV only, at /dev/dock: the phone column with an empty body and the dock, to compare the dock
 * with type-mode, no-mic and the resting dock (?voice=type, ?voice=nomic, ?voice=idle).
 */
export default function DockPreview() {
  const { status } = useSession();
  if (status !== "in") return <p style={{ padding: "24px" }}>Sign in first.</p>;
  return (
    <VoiceProvider>
      <MobileShell
        header="app"
        body={{ padding: "20px", gap: "12px" }}
        footer={<VoiceDock screen="jobs" />}
      >
        {null}
      </MobileShell>
    </VoiceProvider>
  );
}
