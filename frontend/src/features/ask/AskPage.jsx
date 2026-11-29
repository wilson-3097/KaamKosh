// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileAsk = lazy(() => import("@/features/ask/mobile/MobileAsk.jsx"));
const WebAsk = lazy(() => import("@/features/ask/web/WebAsk.jsx"));

/** /ask: questions about money (imran-chat, web-imran-ask). */
export default function AskPage() {
  return useIsWide() ? <WebAsk /> : <MobileAsk />;
}
