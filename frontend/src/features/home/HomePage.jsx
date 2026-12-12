// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import SoloHomePage from "@/features/home/solo/SoloHomePage.tsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const MobileHome = lazy(() => import("@/features/home/mobile/MobileHome.jsx"));
const WebHome = lazy(() => import("@/features/home/web/WebHome.jsx"));

/** /home: the manager's home (meena-home, web-meena-home). */
export default function HomePage() {
  const solo = useSession().me?.shop?.kind === "solo";
  const wide = useIsWide();
  if (solo) return <SoloHomePage />;
  return wide ? <WebHome /> : <MobileHome />;
}
