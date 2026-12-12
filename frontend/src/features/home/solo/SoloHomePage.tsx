import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileSoloHome = lazy(() => import("./MobileSoloHome.tsx"));
const WebSoloHome = lazy(() => import("./WebSoloHome.tsx"));

/** /home of a solo worker: the phone's Home, or the same content in the web shell. */
export default function SoloHomePage() {
  return useIsWide() ? <WebSoloHome /> : <MobileSoloHome />;
}
