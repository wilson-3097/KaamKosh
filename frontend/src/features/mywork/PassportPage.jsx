// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobilePassport from "@/features/mywork/mobile/MobilePassport.jsx";
import WebPassport from "@/features/mywork/web/WebPassport.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /p/:token, public: the Work Passport page, no session, no shell, no voice. */
export default function PassportPage() {
  return useIsWide() ? <WebPassport /> : <MobilePassport />;
}
