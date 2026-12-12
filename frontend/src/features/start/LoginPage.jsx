// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSeo } from "@/lib/seo.ts";

const MobileLogin = lazy(() => import("@/features/start/mobile/MobileLogin.jsx"));
const WebLogin = lazy(() => import("@/features/start/web/WebLogin.jsx"));

/** /login: login, mobile number (login, web-login). */
export default function LoginPage() {
  useSeo({
    path: "/login",
    title: "Log in | KaamKosh",
    description:
      "Log in to KaamKosh with your mobile number. A voice-first job book for small shops and workshops.",
    indexable: true,
  });
  return useIsWide() ? <WebLogin /> : <MobileLogin />;
}
