// Switch file: picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSeo } from "@/lib/seo.ts";

const MobileSignupName = lazy(() => import("@/features/start/mobile/MobileSignupName.jsx"));
const WebSignup = lazy(() => import("@/features/start/web/WebSignup.jsx"));

/** /signup: sign-up step 1, name and shop name. */
export default function SignupPage() {
  useSeo({
    path: "/signup",
    title: "Sign up | KaamKosh",
    description:
      "Create your KaamKosh account. Say the job, and it is written down: a voice-first job book for small shops.",
    indexable: true,
  });
  return useIsWide() ? <WebSignup step={1} /> : <MobileSignupName />;
}
