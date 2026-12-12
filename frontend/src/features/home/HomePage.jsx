// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate } from "react-router-dom";
import SoloHomePage from "@/features/home/solo/SoloHomePage.tsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const MobileHome = lazy(() => import("@/features/home/mobile/MobileHome.jsx"));
const ManagerWebHome = lazy(() => import("@/features/home/roles/ManagerWebHome.tsx"));
const TechnicianWebHome = lazy(() => import("@/features/home/roles/TechnicianWebHome.tsx"));

/** /home: the manager's, the technician's (web only) or the solo worker's home. */
export default function HomePage() {
  const me = useSession().me;
  const solo = me?.shop?.kind === "solo";
  const wide = useIsWide();
  if (solo) return <SoloHomePage />;
  // A technician has a Home on the web only; on the phone their landing stays Jobs.
  if (me?.user?.role === "technician")
    return wide ? <TechnicianWebHome /> : <Navigate to="/jobs" replace />;
  return wide ? <ManagerWebHome /> : <MobileHome />;
}
