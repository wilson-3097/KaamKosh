import { Fragment, lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import AskPage from "@/features/ask/AskPage.jsx";
import CommunityPage from "@/features/community/CommunityPage.tsx";
import CustomerPage from "@/features/customer/CustomerPage.jsx";
import HisaabPage from "@/features/hisaab/HisaabPage.jsx";
import HomePage from "@/features/home/HomePage.jsx";
import TilePage from "@/features/home/TilePage.jsx";
import JobPage from "@/features/job/JobPage.jsx";
import JobsPage from "@/features/jobs/JobsPage.jsx";
import MyWorkPage from "@/features/mywork/MyWorkPage.jsx";
import PassportPage from "@/features/mywork/PassportPage.jsx";
import PendingPage from "@/features/pending/PendingPage.jsx";
import ProfilePage from "@/features/profile/ProfilePage.jsx";
import LanguageSettingsPage from "@/features/settings/LanguageSettingsPage.tsx";
import LanguagePage from "@/features/start/LanguagePage.jsx";
import LoginPage from "@/features/start/LoginPage.jsx";
import { afterLogin } from "@/features/start/logic.js";
import OtpPage from "@/features/start/OtpPage.jsx";
import SignupOtpPage from "@/features/start/SignupOtpPage.jsx";
import SignupPage from "@/features/start/SignupPage.jsx";
import SignupTeamPage from "@/features/start/SignupTeamPage.jsx";
import SummaryPage from "@/features/summary/SummaryPage.jsx";
import TeamPage from "@/features/team/TeamPage.tsx";
import Quiet from "@/layouts/Quiet.jsx";
import Unreachable from "@/layouts/Unreachable.jsx";
import { useSession } from "@/session/index.jsx";
import { landingFor, useSections } from "@/session/sections.js";

// The kit gallery (DEV only). Vite drops the import from a production build.
const KitGallery = import.meta.env.DEV
  ? lazy(() => import("@/components/ts/gallery/KitGallery.jsx"))
  : null;

// The other DEV galleries (/dev/*), also lazy and outside every guard.
const DevRoutes = import.meta.env.DEV ? lazy(() => import("@/features/dev/DevRoutes.jsx")) : null;

// Lazy: its scene code is only needed by a signed-out visitor at "/".
const LandingPage = lazy(() => import("@/features/landing/LandingPage.tsx"));

/** "/" and unknown paths. Signed out at "/" shows the landing page. */
function Home() {
  const { status, me } = useSession();
  const { pathname } = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  // The site's front door is the landing page, for everyone. The installed app has no use for it
  // and opens straight on the person's home.
  const installed =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  if (pathname === "/" && !(status === "in" && installed)) return <LandingPage />;
  return <Navigate to={status === "in" ? landingFor(me) : "/login"} replace />;
}

/** Start pages: for someone signed out. */
function StartOnly() {
  const { status, me } = useSession();
  const location = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (status === "in") {
    return <Navigate to={afterLogin(location.state, landingFor(me))} replace />;
  }
  return <Outlet />;
}

/** Signed-in pages, wrapped once in `Wrap` (the voice loop). */
function SignedIn({ wrap: Wrap }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  // The address (with its view, filter and month) is kept, so the login ends where the person was going.
  if (status !== "in") {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }
  return (
    <Wrap>
      <Outlet />
    </Wrap>
  );
}

/** A section page, only for someone who has that section. */
function Section({ name, children }) {
  const sections = useSections();
  if (!sections.some((item) => item.key === name)) return <Navigate to="/jobs" replace />;
  return children;
}

/** /jobs/:id with a positive whole number, else back to the list. */
function JobRoute() {
  const { id } = useParams();
  const number = Number(id);
  if (!Number.isInteger(number) || number <= 0) return <Navigate to="/jobs" replace />;
  return <JobPage />;
}

/** Every route (ARCHITECTURE 4.1). `wrap` is put around the signed-in pages only. */
export default function AppRoutes({ wrap = Fragment }) {
  return (
    <Suspense fallback={<Quiet />}>
      <Routes>
        <Route path="/p/:token" element={<PassportPage />} />
        {import.meta.env.DEV ? (
          <Route
            path="/dev/kit"
            element={
              <Suspense fallback={null}>
                <KitGallery />
              </Suspense>
            }
          />
        ) : null}
        {import.meta.env.DEV ? (
          <Route
            path="/dev/*"
            element={
              <Suspense fallback={null}>
                <DevRoutes />
              </Suspense>
            }
          />
        ) : null}
        <Route element={<StartOnly />}>
          <Route path="/language" element={<LanguagePage />} />
        </Route>
        <Route element={<StartOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/otp" element={<OtpPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/signup/otp" element={<SignupOtpPage />} />
          <Route path="/signup/team" element={<SignupTeamPage />} />
        </Route>
        <Route element={<SignedIn wrap={wrap} />}>
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:id" element={<JobRoute />} />
          <Route
            path="/pending"
            element={
              <Section name="pending">
                <PendingPage />
              </Section>
            }
          />
          <Route
            path="/home"
            element={
              <Section name="home">
                <HomePage />
              </Section>
            }
          />
          <Route
            path="/home/:tile"
            element={
              // tiles are the manager's: a solo worker has the home section but no tiles
              <Section name="team">
                <TilePage />
              </Section>
            }
          />
          <Route
            path="/team"
            element={
              <Section name="team">
                <TeamPage />
              </Section>
            }
          />
          <Route path="/settings/language" element={<LanguageSettingsPage />} />
          <Route
            path="/hisaab"
            element={
              <Section name="hisaab">
                <HisaabPage />
              </Section>
            }
          />
          <Route
            path="/community"
            element={
              <Section name="community">
                <CommunityPage />
              </Section>
            }
          />
          <Route
            path="/ask"
            element={
              <Section name="ask">
                <AskPage />
              </Section>
            }
          />
          <Route
            path="/customers/:id"
            element={
              <Section name="customers">
                <CustomerPage />
              </Section>
            }
          />
          <Route
            path="/my-work"
            element={
              <Section name="mywork">
                <MyWorkPage />
              </Section>
            }
          />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/summary" element={<SummaryPage />} />
        </Route>
        <Route path="*" element={<Home />} />
      </Routes>
    </Suspense>
  );
}
