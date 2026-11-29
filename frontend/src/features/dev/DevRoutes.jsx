import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

// Decision D8: each DEV gallery is its own lazy chunk; a production build never reaches this file.
const RepliesGallery = lazy(() => import("@/features/voice/mobile/RepliesGallery.jsx"));
const StatesGallery = lazy(() => import("@/features/voice/web/StatesGallery.jsx"));
const DockPreview = lazy(() => import("@/features/voice/dev/DockPreview.jsx"));

/**
 * DEV only (routes.jsx mounts it, lazily and outside every guard, at /dev/* behind import.meta.env.DEV):
 * pages that show states the live data or a headless browser cannot reach. /dev/kit is declared in
 * routes.jsx itself.
 */
export default function DevRoutes() {
  return (
    <Routes>
      <Route
        path="replies"
        element={
          <Suspense fallback={null}>
            <RepliesGallery />
          </Suspense>
        }
      />
      <Route
        path="voice-states"
        element={
          <Suspense fallback={null}>
            <StatesGallery />
          </Suspense>
        }
      />
      <Route
        path="dock"
        element={
          <Suspense fallback={null}>
            <DockPreview />
          </Suspense>
        }
      />
    </Routes>
  );
}
