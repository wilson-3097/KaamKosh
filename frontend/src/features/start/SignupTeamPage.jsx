// Switch file: picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileSignupKind = lazy(() => import("@/features/start/mobile/MobileSignupKind.jsx"));
const WebSignup = lazy(() => import("@/features/start/web/WebSignup.jsx"));

/** /signup/team: sign-up step 2, the role cards (the technician types the team code here). */
export default function SignupTeamPage() {
  return useIsWide() ? <WebSignup step={2} /> : <MobileSignupKind />;
}
