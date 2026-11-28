// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileHome = lazy(() => import("@/features/home/mobile/MobileHome.jsx"));
const WebHome = lazy(() => import("@/features/home/web/WebHome.jsx"));

/** /home: the manager's home (meena-home, web-meena-home). */
export default function HomePage() {
  return useIsWide() ? <WebHome /> : <MobileHome />;
}
