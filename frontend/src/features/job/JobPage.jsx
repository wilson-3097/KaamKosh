// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

const MobileShopJob = lazy(() => import("@/features/job/mobile/MobileShopJob.jsx"));
const MobileSoloJob = lazy(() => import("@/features/job/mobile/MobileSoloJob.jsx"));
const WebShopJob = lazy(() => import("@/features/job/web/WebShopJob.jsx"));
const WebSoloJob = lazy(() => import("@/features/job/web/WebSoloJob.jsx"));

/** /jobs/:id (the id is checked by the route): imran-job, raju-job141, web-raju-job141. */
export default function JobPage() {
  const web = useIsWide();
  const { me } = useSession();
  const solo = me?.shop?.kind === "solo";
  if (web) return solo ? <WebSoloJob /> : <WebShopJob />;
  return solo ? <MobileSoloJob /> : <MobileShopJob />;
}
