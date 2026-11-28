import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { VoiceProvider } from "@/features/voice/VoiceProvider.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";
import AppRoutes from "@/routes.jsx";
import { createQueryClient, SessionProvider } from "@/session/index.jsx";

/** Providers, outermost first: data, language, session, router; the voice loop wraps signed-in pages. */
export default function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <SessionProvider>
          <BrowserRouter>
            <AppRoutes wrap={VoiceProvider} />
          </BrowserRouter>
        </SessionProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
