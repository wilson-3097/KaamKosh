// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileOtp = lazy(() => import("@/features/start/mobile/MobileOtp.jsx"));

/** /login/otp: the phone's OTP step (otp). The web login holds number and OTP on one page. */
export default function OtpPage() {
  const location = useLocation();
  if (useIsWide()) return <Navigate to="/login" replace state={location.state} />;
  return <MobileOtp />;
}
