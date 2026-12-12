import "@fontsource-variable/hanken-grotesk/wght.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource/dm-mono/latin-400.css";
import "@fontsource/dm-mono/latin-ext-400.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/500.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "@fontsource/noto-sans-kannada/400.css";
import "@fontsource/noto-sans-kannada/500.css";
import "@fontsource/noto-sans-kannada/600.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/500.css";
import "@fontsource/noto-sans-bengali/600.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-tamil/500.css";
import "@fontsource/noto-sans-tamil/600.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App.jsx";
import "@/index.css";
import { API_KIND, api, currentToken } from "@/api";
import { reloadOnAppUpdate } from "@/session/appUpdate.js";
import { reportIfSessionLost } from "@/session/queryClient.js";
import { setLiveTextSource } from "@/speech/liveText.js";
import { setAudioSource } from "@/speech/speak.js";

reloadOnAppUpdate();
// Spoken lines come from the server's voice first (Chrome's own is silent on some Macs); the mock API has none.
// A refused session is reported here like it is for every other call.
if (API_KIND === "live") {
  setAudioSource((text, lang, timeoutMs) =>
    api.tts(text, lang, { timeoutMs }).catch((error) => {
      reportIfSessionLost(error);
      throw error;
    }),
  );
  // Live words while speaking: the same host, ws for http and wss for https. The token is sent in the first
  // message (never in the URL): the one the HTTP client holds now.
  setLiveTextSource({
    url: `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/api/stt/stream`,
    getToken: currentToken,
  });
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
