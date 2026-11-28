import { Route, Routes } from "react-router-dom";
import DockPreview from "@/features/voice/dev/DockPreview.jsx";
import RepliesGallery from "@/features/voice/mobile/RepliesGallery.jsx";
import StatesGallery from "@/features/voice/web/StatesGallery.jsx";

/**
 * DEV only (routes.jsx mounts it at /dev/* behind import.meta.env.DEV): pages that show states the
 * live data or a headless browser cannot reach. /dev/kit is declared in routes.jsx itself.
 */
export default function DevRoutes() {
  return (
    <Routes>
      <Route path="replies" element={<RepliesGallery />} />
      <Route path="voice-states" element={<StatesGallery />} />
      <Route path="dock" element={<DockPreview />} />
    </Routes>
  );
}
