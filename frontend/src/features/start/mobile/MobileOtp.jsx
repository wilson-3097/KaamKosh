// en-otp / hi-otp: the four OTP boxes of a login. The fourth digit, or Log in, sends it.
// The artboard draws the wrong-OTP state: red boxes and the error line under them.
import { useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { rememberMobile } from "@/lib/device.js";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import LoginOtpHint from "../LoginOtpHint.jsx";
import { afterLogin, errorWords } from "../logic.js";
import { fullNumber, OtpBoxes64, StartParagraph } from "./parts.jsx";

const BODY = { padding: "24px 24px", gap: "18px" };

/** /login/otp: needs the number from the login page, else goes back to it. */
export default function MobileOtp() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useSession();
  const mobile = location.state?.mobile;
  const from = location.state?.from;
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  if (typeof mobile !== "string" || mobile.length !== 10) return <Navigate to="/login" replace />;

  // Only a wrong OTP turns the boxes red; a lost network or "wait" is the line alone.
  const wrong = error?.key === "start.wrongOtp";

  const submit = async (digits = otp) => {
    if (digits.length !== 4 || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const me = await login(mobile, digits);
      rememberMobile(mobile);
      navigate(afterLogin(location.state, landingFor(me)), { replace: true });
    } catch (failure) {
      setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <MobileShell header="brand" body={BODY} onSubmit={() => submit()}>
      <MBackLink to="/login" replace state={{ mobile, from }}>
        {t("m.start.changeNumber")}
      </MBackLink>
      <PageTitle24>{t("m.start.enterOtp")}</PageTitle24>
      <StartParagraph>{t("m.start.otpFor", { number: fullNumber(mobile) })}</StartParagraph>
      <LoginOtpHint
        mobile={mobile}
        onCreated={(code) => {
          setOtp(code);
          submit(code);
        }}
      />
      <OtpBoxes64
        autoFocus
        value={otp}
        error={wrong}
        onChange={(next) => {
          setOtp(next);
          setError(null);
        }}
        onComplete={submit}
      />
      {error ? <MErrorLine>{t(error.key, error.vars)}</MErrorLine> : null}
      <MButton type="submit" variant="primary" size="56" busy={busy} disabled={otp.length !== 4}>
        {t("start.login")}
      </MButton>
    </MobileShell>
  );
}
