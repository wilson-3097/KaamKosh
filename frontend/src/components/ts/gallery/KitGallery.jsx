import { lazy, Suspense } from "react";
import { FONT } from "../tokens.js";
import GalleryShared from "./GalleryShared.jsx";

const GalleryMobile = lazy(() => import("./GalleryMobile.jsx"));
const GalleryWeb = lazy(() => import("./GalleryWeb.jsx"));

const PAGE = {
  minHeight: "100dvh",
  background: "var(--surface-page)",
  color: "var(--ink)",
  fontFamily: FONT,
};
const WRAP = { maxWidth: "1440px", margin: "0 auto", padding: "24px 32px 64px" };

/** /dev/kit, DEV only: every kit part in every variant with the artboards' sample text. */
export default function KitGallery() {
  return (
    <div style={PAGE}>
      <main style={WRAP}>
        <h1 style={{ margin: "0", font: "var(--text-title-lg)" }}>Kit gallery</h1>
        <GalleryShared />
        <Suspense fallback={null}>
          <GalleryMobile />
        </Suspense>
        <Suspense fallback={null}>
          <GalleryWeb />
        </Suspense>
      </main>
    </div>
  );
}
