// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileShopJobs from "@/features/jobs/mobile/MobileShopJobs.jsx";
import MobileSoloJobs from "@/features/jobs/mobile/MobileSoloJobs.jsx";
import WebShopJobs from "@/features/jobs/web/WebShopJobs.jsx";
import WebSoloJobs from "@/features/jobs/web/WebSoloJobs.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

/** /jobs: by layout mode and shop kind (imran-jobs, raju-jobs, web-imran-jobs, web-raju-jobs). */
export default function JobsPage() {
  const web = useIsWide();
  const { me } = useSession();
  const solo = me?.shop?.kind === "solo";
  if (web) return solo ? <WebSoloJobs /> : <WebShopJobs />;
  return solo ? <MobileSoloJobs /> : <MobileShopJobs />;
}
