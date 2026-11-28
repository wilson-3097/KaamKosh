// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileLogin from "@/features/start/mobile/MobileLogin.jsx";
import WebLogin from "@/features/start/web/WebLogin.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /login: login, mobile number (login, web-login). */
export default function LoginPage() {
  return useIsWide() ? <WebLogin /> : <MobileLogin />;
}
