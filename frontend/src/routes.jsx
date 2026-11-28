import { RotateCw, WifiOff } from "lucide-react";
import { Fragment } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/kk";
import JobPage from "@/features/job/JobPage.jsx";
import JobsPage from "@/features/jobs/JobsPage.jsx";
import MyWorkPage from "@/features/mywork/MyWorkPage.jsx";
import PassportPage from "@/features/mywork/PassportPage.jsx";
import LanguagePage from "@/features/start/LanguagePage.jsx";
import LoginPage from "@/features/start/LoginPage.jsx";
import OtpPage from "@/features/start/OtpPage.jsx";
import { afterLogin } from "@/features/start/parts.jsx";
import SignupOtpPage from "@/features/start/SignupOtpPage.jsx";
import SignupPage from "@/features/start/SignupPage.jsx";
import SignupTeamPage from "@/features/start/SignupTeamPage.jsx";
import SummaryPage from "@/features/summary/SummaryPage.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { useSession } from "@/session/index.jsx";
import { sectionsFor, useSections } from "@/session/sections.js";

export { sectionsFor, useSections };

/** Shown while the stored session is being checked: paper, nothing else. */
function Quiet() {
  return <div aria-busy="true" className="h-dvh bg-paper" />;
}

/**
 * The kept session could not be checked (no network, the server is restarting). The person is
 * still signed in, so this is not the login: one line, and Retry. The check also goes on by itself.
 */
function Unreachable() {
  const { retry, checking } = useSession();
  const t = useT();
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-[20px] bg-paper px-[20px] pt-safe text-body text-ink">
      <p role="alert" className="m-0 flex items-center gap-2 text-center text-body">
        <WifiOff aria-hidden="true" size={22} className="flex-none text-late" />
        {t("shell.unreachable")}
      </p>
      <Button
        variant="outline"
        icon={RotateCw}
        onClick={retry}
        disabled={checking}
        aria-busy={checking ? true : undefined}
      >
        {t("action.retry")}
      </Button>
    </div>
  );
}

/** "/" and unknown paths. */
function Home() {
  const { status } = useSession();
  const { chosen } = useLang();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (!chosen) return <Navigate to="/language" replace />;
  return <Navigate to={status === "in" ? "/jobs" : "/login"} replace />;
}

/** Start pages: for someone signed out. `needsLang` sends to /language first. */
function StartOnly({ needsLang = false }) {
  const { status } = useSession();
  const { chosen } = useLang();
  const location = useLocation();
  if (status === "loading") return <Quiet />;
  if (status === "unreachable") return <Unreachable />;
  if (status === "in" && chosen) return <Navigate to={afterLogin(location.state)} replace />;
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
  if (!chosen) return <Navigate to="/language" replace />;
  // The address is kept, so the login ends where the person was going.
  if (status !== "in") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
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

/**
 * /jobs and /jobs/:id. A job is a pushed page on the phone and the right-hand panel of Jobs on the
 * web. One route holds both addresses, so on the web the list stays mounted (its scroll and the
 * typed text survive) when a job is opened.
 */
function JobRoute() {
  const { id } = useParams();
  const wide = useIsWide();
  return wide || id === undefined ? <JobsPage /> : <JobPage />;
}

/** Every route. `wrap` is a component put around the signed-in pages only. */
export default function AppRoutes({ wrap = Fragment }) {
  return (
    <Routes>
      <Route path="/p/:token" element={<PassportPage />} />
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
        <Route path="/jobs/:id?" element={<JobRoute />} />
        <Route
          path="/summary"
          element={
            <Section name="summary">
              <SummaryPage />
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
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
