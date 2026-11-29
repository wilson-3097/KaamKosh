// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileSignupKind = lazy(() => import("@/features/start/mobile/MobileSignupKind.jsx"));
const WebSignup = lazy(() => import("@/features/start/web/WebSignup.jsx"));

/** /signup/team: sign-up step 3, alone or a team (signup-kind, web-signup). */
export default function SignupTeamPage() {
  return useIsWide() ? <WebSignup step={3} /> : <MobileSignupKind />;
}
