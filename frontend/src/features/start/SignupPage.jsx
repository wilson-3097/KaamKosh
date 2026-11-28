// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import MobileSignupName from "@/features/start/mobile/MobileSignupName.jsx";
import WebSignup from "@/features/start/web/WebSignup.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";

/** /signup: sign-up step 1, name and number (signup-name, web-signup). */
export default function SignupPage() {
  return useIsWide() ? <WebSignup step={1} /> : <MobileSignupName />;
}
