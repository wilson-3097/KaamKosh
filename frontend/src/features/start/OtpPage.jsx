// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileOtp = lazy(() => import("@/features/start/mobile/MobileOtp.jsx"));
const WebLogin = lazy(() => import("@/features/start/web/WebLogin.jsx"));

/** /login/otp: the login card at the code step, needs the number from the login page (otp). */
export default function OtpPage() {
  const mobile = useLocation().state?.mobile;
  const wide = useIsWide();
  if (!wide) return <MobileOtp />;
  if (typeof mobile !== "string" || mobile.length !== 10) return <Navigate to="/login" replace />;
  return <WebLogin atCode />;
}
