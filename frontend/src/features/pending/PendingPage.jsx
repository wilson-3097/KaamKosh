// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate } from "react-router-dom";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const MobilePending = lazy(() => import("@/features/pending/mobile/MobilePending.jsx"));

/** /pending: the phone's pending-money page (imran-pending). The web shows it as a Jobs filter or on Home. */
export default function PendingPage() {
  const web = useIsWide();
  const { me } = useSession();
  if (!web) return <MobilePending />;
  return <Navigate to={me?.user?.role === "manager" ? "/home" : "/jobs?filter=pending"} replace />;
}
