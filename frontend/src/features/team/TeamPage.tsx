import { lazy } from "react";
import { useIsWide } from "@/layouts/useIsWide.js";

const MobileTeam = lazy(() => import("./mobile/MobileTeam.tsx"));
const WebTeamLanes = lazy(() => import("./web/TeamLanes.tsx"));

/** /team (manager only): each technician's lane, the cost requests, hand a job over. */
export default function TeamPage() {
  return useIsWide() ? <WebTeamLanes /> : <MobileTeam />;
}
