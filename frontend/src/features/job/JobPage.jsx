// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileShopJob from "@/features/job/mobile/MobileShopJob.jsx";
import MobileSoloJob from "@/features/job/mobile/MobileSoloJob.jsx";
import WebShopJob from "@/features/job/web/WebShopJob.jsx";
import WebSoloJob from "@/features/job/web/WebSoloJob.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";

/** /jobs/:id (the id is checked by the route): imran-job, raju-job141, web-raju-job141. */
export default function JobPage() {
  const web = useIsWide();
  const { me } = useSession();
  const solo = me?.shop?.kind === "solo";
  if (web) return solo ? <WebSoloJob /> : <WebShopJob />;
  return solo ? <MobileSoloJob /> : <MobileShopJob />;
}
