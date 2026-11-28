// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileHome from "@/features/home/mobile/MobileHome.jsx";
import WebHome from "@/features/home/web/WebHome.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /home: the manager's home (meena-home, web-meena-home). */
export default function HomePage() {
  return useIsWide() ? <WebHome /> : <MobileHome />;
}
