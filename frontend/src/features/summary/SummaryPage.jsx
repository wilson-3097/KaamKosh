// Switch file (F2; read-only afterwards): picks the leaf page for this address (ARCHITECTURE 3.2, 4.1).
import { Navigate } from "react-router-dom";
import { useSession } from "@/session/index.jsx";
import { useSections } from "@/session/sections.js";

/** /summary, the old address: a manager goes Home, a solo worker to Hisaab, anyone else to Jobs. */
export default function SummaryPage() {
  const sections = useSections();
  const { me } = useSession();
  const has = (key) => sections.some((item) => item.key === key);
  if (has("home")) return <Navigate to="/home" replace />;
  if (me?.user?.role === "solo" && has("hisaab")) return <Navigate to="/hisaab" replace />;
  return <Navigate to="/jobs" replace />;
}
