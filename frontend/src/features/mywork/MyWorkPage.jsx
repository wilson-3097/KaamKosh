// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileMyWork from "@/features/mywork/mobile/MobileMyWork.jsx";
import WebMyWork from "@/features/mywork/web/WebMyWork.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /my-work: finished work and the share link (raju-mera-kaam, web-raju-mywork). */
export default function MyWorkPage() {
  return useIsWide() ? <WebMyWork /> : <MobileMyWork />;
}
