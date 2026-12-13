import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, useLocation } from "react-router-dom";
import "@/features/install/install.css";
import InstallPrompt from "@/features/install/InstallPrompt.tsx";
import { VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import { applySeo, PUBLIC_PATHS } from "@/lib/seo.ts";
import AppRoutes from "@/routes.jsx";
import { createQueryClient, SessionProvider } from "@/session/index.jsx";

/** Every route that is not a public page is noindex; the public pages set their own head with useSeo. */
function PrivateRouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!PUBLIC_PATHS.includes(pathname)) applySeo({ path: pathname });
  }, [pathname]);
  return null;
}

/** Providers, outermost first: data, language, session, router; the voice loop wraps signed-in pages. */
export default function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <SessionProvider>
          <BrowserRouter>
            <InstallPrompt />
            <PrivateRouteSeo />
            <AppRoutes wrap={VoiceProvider} />
          </BrowserRouter>
        </SessionProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
