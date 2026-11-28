// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileLanguage from "@/features/start/mobile/MobileLanguage.jsx";
import WebLanguage from "@/features/start/web/WebLanguage.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /language: choose the screen language before login (not drawn; ARCHITECTURE 10.2). */
export default function LanguagePage() {
  return useIsWide() ? <WebLanguage /> : <MobileLanguage />;
}
