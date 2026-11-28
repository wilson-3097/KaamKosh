// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileMyWork = lazy(() => import("@/features/mywork/mobile/MobileMyWork.jsx"));
const WebMyWork = lazy(() => import("@/features/mywork/web/WebMyWork.jsx"));

/** /my-work: finished work and the share link (raju-mera-kaam, web-raju-mywork). */
export default function MyWorkPage() {
  return useIsWide() ? <WebMyWork /> : <MobileMyWork />;
}
