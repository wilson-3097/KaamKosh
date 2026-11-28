// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const MobileShopJobs = lazy(() => import("@/features/jobs/mobile/MobileShopJobs.jsx"));
const MobileSoloJobs = lazy(() => import("@/features/jobs/mobile/MobileSoloJobs.jsx"));
const WebShopJobs = lazy(() => import("@/features/jobs/web/WebShopJobs.jsx"));
const WebSoloJobs = lazy(() => import("@/features/jobs/web/WebSoloJobs.jsx"));

/** /jobs: by layout mode and shop kind (imran-jobs, raju-jobs, web-imran-jobs, web-raju-jobs). */
export default function JobsPage() {
  const web = useIsWide();
  const { me } = useSession();
  const solo = me?.shop?.kind === "solo";
  if (web) return solo ? <WebSoloJobs /> : <WebShopJobs />;
  return solo ? <MobileSoloJobs /> : <MobileShopJobs />;
}
