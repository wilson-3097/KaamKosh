// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileAsk from "@/features/ask/mobile/MobileAsk.jsx";
import WebAsk from "@/features/ask/web/WebAsk.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /ask: questions about money (imran-chat, web-imran-ask). */
export default function AskPage() {
  return useIsWide() ? <WebAsk /> : <MobileAsk />;
}
