// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileHisaab from "@/features/hisaab/mobile/MobileHisaab.jsx";
import WebHisaab from "@/features/hisaab/web/WebHisaab.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /hisaab: the money summary (imran-hisaab, meena-hisaab, web-imran-hisaab, web-meena-hisaab). */
export default function HisaabPage() {
  return useIsWide() ? <WebHisaab /> : <MobileHisaab />;
}
