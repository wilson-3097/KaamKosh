import { Fragment, lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import AskPage from "@/features/ask/AskPage.jsx";
import CustomerPage from "@/features/customer/CustomerPage.jsx";
import HisaabPage from "@/features/hisaab/HisaabPage.jsx";
import HomePage from "@/features/home/HomePage.jsx";
import TilePage from "@/features/home/TilePage.jsx";
import JobPage from "@/features/job/JobPage.jsx";
import JobsPage from "@/features/jobs/JobsPage.jsx";
import MyWorkPage from "@/features/mywork/MyWorkPage.jsx";
import PassportPage from "@/features/mywork/PassportPage.jsx";
import PendingPage from "@/features/pending/PendingPage.jsx";
import LanguagePage from "@/features/start/LanguagePage.jsx";
import LoginPage from "@/features/start/LoginPage.jsx";
import { afterLogin } from "@/features/start/logic.js";
import OtpPage from "@/features/start/OtpPage.jsx";
import SignupOtpPage from "@/features/start/SignupOtpPage.jsx";
import SignupPage from "@/features/start/SignupPage.jsx";
import SignupTeamPage from "@/features/start/SignupTeamPage.jsx";
import SummaryPage from "@/features/summary/SummaryPage.jsx";
import WordsPage from "@/features/words/WordsPage.jsx";
import { useLang } from "@/i18n/index.jsx";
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

/** "/" and unknown paths. */
function Home() {
  const { status, me } = useSession();
  const { chosen } = useLang();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (!chosen) return <Navigate to="/language" replace />;
  return <Navigate to={status === "in" ? landingFor(me) : "/login"} replace />;
}

/** Start pages: for someone signed out. `needsLang` sends to /language first. */
function StartOnly({ needsLang = false }) {
  const { status, me } = useSession();
  const { chosen } = useLang();
  const location = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (status === "in" && chosen) {
    return <Navigate to={afterLogin(location.state, landingFor(me))} replace />;
  }
  if (needsLang && !chosen) return <Navigate to="/language" replace />;
  return <Outlet />;
}

/** Signed-in pages, wrapped once in `Wrap` (the voice loop). */
function SignedIn({ wrap: Wrap }) {
  const { status } = useSession();
  const { chosen } = useLang();
  const location = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (!chosen) {
    return (
      <Navigate to="/language" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }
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

/** A page for the owner (manager or solo worker) only: a technician is sent to the jobs. */
function OwnerOnly({ children }) {
  const { me } = useSession();
  const role = me?.user?.role;
  if (role !== "manager" && role !== "solo") return <Navigate to="/jobs" replace />;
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
        <Route element={<StartOnly needsLang />}>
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
              <Section name="home">
                <TilePage />
              </Section>
            }
          />
          <Route
            path="/hisaab"
            element={
              <Section name="hisaab">
                <HisaabPage />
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
          <Route
            path="/words"
            element={
              <OwnerOnly>
                <WordsPage />
              </OwnerOnly>
            }
          />
          <Route path="/summary" element={<SummaryPage />} />
        </Route>
        <Route path="*" element={<Home />} />
      </Routes>
    </Suspense>
  );
}
