import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileLanguage = lazy(() => import("@/features/start/mobile/MobileLanguage.jsx"));
const WebLanguage = lazy(() => import("@/features/start/web/WebLanguage.jsx"));

/** /settings/language (signed in): the same language screen as /language, inside the shell. */
export default function LanguageSettingsPage() {
  return useIsWide() ? <WebLanguage signedIn /> : <MobileLanguage signedIn />;
}
