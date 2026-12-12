// Switch file: picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileSignupOtp = lazy(() => import("@/features/start/mobile/MobileSignupOtp.jsx"));
const WebSignup = lazy(() => import("@/features/start/web/WebSignup.jsx"));

/** /signup/otp: sign-up step 3, the phone number and its code. */
export default function SignupOtpPage() {
  return useIsWide() ? <WebSignup step={3} /> : <MobileSignupOtp />;
}
