// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { lazy } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileTileList = lazy(() => import("@/features/home/mobile/MobileTileList.jsx"));

const TILES = ["open", "late", "parts", "awaiting"];
// The web shows a tile's jobs as the Jobs table with that filter (ARCHITECTURE 4.1).
const WEB_FILTER = { open: "open", late: "late", parts: "waiting_parts" };

/** /home/:tile: a manager's tile list (meena-overdue). */
export default function TilePage() {
  const web = useIsWide();
  const { tile } = useParams();
  if (!TILES.includes(tile)) return <Navigate to="/home" replace />;
  if (!web) return <MobileTileList />;
  if (tile === "awaiting") return <Navigate to="/home" replace />;
  return <Navigate to={`/jobs?view=table&filter=${WEB_FILTER[tile]}`} replace />;
}
