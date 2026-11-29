// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobilePassport = lazy(() => import("@/features/mywork/mobile/MobilePassport.jsx"));
const WebPassport = lazy(() => import("@/features/mywork/web/WebPassport.jsx"));

/** /p/:token, public: the Work Passport page, no session, no shell, no voice. */
export default function PassportPage() {
  return useIsWide() ? <WebPassport /> : <MobilePassport />;
}
