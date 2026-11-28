// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileLanguage = lazy(() => import("@/features/start/mobile/MobileLanguage.jsx"));
const WebLanguage = lazy(() => import("@/features/start/web/WebLanguage.jsx"));

/** /language: choose the screen language before login (not drawn; ARCHITECTURE 10.2). */
export default function LanguagePage() {
  return useIsWide() ? <WebLanguage /> : <MobileLanguage />;
}
