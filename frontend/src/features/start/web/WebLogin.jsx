// web-login: the number and the OTP on one card. The number comes first; its button opens the OTP
// boxes under it, "Change" opens the number again and clears the OTP.
import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { mobileDigits } from "@/components/ts/m/MField.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useHealth } from "@/data/queries.js";
import { useT } from "@/i18n/index.jsx";
import { rememberMobile } from "@/lib/device.js";
import { groupMobile } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import BrowserNote from "../BrowserNote.jsx";
import DemoRoles from "../DemoRoles.jsx";
import LoginOtpHint from "../LoginOtpHint.jsx";
import { afterLogin, errorWords } from "../logic.js";
import { AuthPage } from "./AuthPage.jsx";
import { CardHeading, FIELD_INPUT, Field, LinkButton, OtpFieldset, SwitchLine } from "./parts.jsx";

/** /login on a wide screen (web-login). */
export default function WebLogin() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useSession();
  const health = useHealth();
  const signupOffered = health.data?.features?.includes("signup") === true;
  const kept = location.state?.mobile;
  const [mobile, setMobile] = useState(() => (typeof kept === "string" ? mobileDigits(kept) : ""));
  const [stage, setStage] = useState(() => (mobile.length === 10 ? "otp" : "number"));
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const numberBox = useRef(null);
  const asking = stage === "otp";

  const change = () => {
    setStage("number");
    setOtp("");
    setError(null);
    numberBox.current?.focus();
  };

  const submit = async (digits = otp) => {
    if (!asking) {
      if (mobile.length === 10) setStage("otp");
      return;
    }
    if (digits.length !== 4 || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await login(mobile, digits);
      rememberMobile(mobile);
      navigate(afterLogin(location.state), { replace: true });
    } catch (failure) {
      setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <AuthPage
      label={t("start.login")}
      onSubmit={() => submit()}
      footer={<DemoRoles variant="web" />}
    >
      <CardHeading title={t("start.login")} subtitle={t("w.start.login.subtitle")} />
      <Field
        label={t("w.start.mobile")}
        prefix="+91"
        link={asking ? <LinkButton onClick={change}>{t("w.start.change")}</LinkButton> : null}
      >
        <input
          ref={numberBox}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          // biome-ignore lint/a11y/noAutofocus: the number is the first thing on the page
          autoFocus={!asking}
          readOnly={asking}
          value={groupMobile(mobile)}
          style={FIELD_INPUT}
          onChange={(event) => setMobile(mobileDigits(event.target.value))}
        />
      </Field>
      {asking ? (
        <LoginOtpHint
          mobile={mobile}
          onCreated={(code) => {
            setOtp(code);
            submit(code);
          }}
        />
      ) : null}
      {asking ? (
        <OtpFieldset
          autoFocus
          value={otp}
          invalid={error?.key === "start.wrongOtp"}
          error={error ? t(error.key, error.vars) : null}
          onChange={(next) => {
            setOtp(next);
            setError(null);
          }}
          onComplete={submit}
        />
      ) : null}
      <WButton
        variant="primary"
        size={44}
        type="submit"
        disabled={asking ? otp.length !== 4 : mobile.length !== 10}
        busy={busy}
      >
        {asking ? t("start.login") : t("w.start.getOtp")}
      </WButton>
      <BrowserNote variant="web" />
      {signupOffered ? (
        <SwitchLine>
          {t("w.start.newHere")}
          <Link to="/signup" style={{ fontWeight: "600", color: "var(--primary-text)" }}>
            {t("w.start.signup")}
          </Link>
        </SwitchLine>
      ) : null}
    </AuthPage>
  );
}
