// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileHisaab = lazy(() => import("@/features/hisaab/mobile/MobileHisaab.jsx"));
const WebHisaab = lazy(() => import("@/features/hisaab/web/WebHisaab.jsx"));

/** /hisaab: the money summary (imran-hisaab, meena-hisaab, web-imran-hisaab, web-meena-hisaab). */
export default function HisaabPage() {
  return useIsWide() ? <WebHisaab /> : <MobileHisaab />;
}
