// Switch file: picks the leaf page for /words. The leaves are the account unit's.
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileWords = lazy(() => import("@/features/words/mobile/MobileWords.jsx"));
const WebWords = lazy(() => import("@/features/words/web/WebWords.jsx"));

/** /words: "Words I learned" (manager and solo only; routes.jsx sends a technician away). */
export default function WordsPage() {
  return useIsWide() ? <WebWords /> : <MobileWords />;
}
