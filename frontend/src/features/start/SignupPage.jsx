// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileSignupName = lazy(() => import("@/features/start/mobile/MobileSignupName.jsx"));
const WebSignup = lazy(() => import("@/features/start/web/WebSignup.jsx"));

/** /signup: sign-up step 1, name and number (signup-name, web-signup). */
export default function SignupPage() {
  return useIsWide() ? <WebSignup step={1} /> : <MobileSignupName />;
}
