import { Lock } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { afterLogin, errorWords, fullNumber, OtpEntry, StartFrame } from "./parts.jsx";

/** The OTP for a login: four masked boxes. The fourth digit, or Start, logs in. */
export default function OtpPage() {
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

  const submit = async (digits = otp) => {
    if (digits.length !== 4 || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await login(mobile, digits);
      navigate(afterLogin(location.state), { replace: true });
    } catch (failure) {
      setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <StartFrame
      back="/login"
      backState={{ mobile, from }}
      gap={32}
      onSubmit={() => submit()}
      footer={
        <Button
          type="submit"
          icon={Lock}
          full
          disabled={busy || otp.length !== 4}
          aria-busy={busy ? true : undefined}
        >
          {t("action.start")}
        </Button>
      }
    >
      <h1 className="m-0 text-title">{t("parts.otp")}</h1>
      <p className="tabular m-0 mt-[4px] text-small text-ink-2">
        {t("start.sentTo", { number: fullNumber(mobile) })}
      </p>
      <OtpEntry
        className="mt-[32px]"
        value={otp}
        onChange={(next) => {
          setOtp(next);
          setError(null);
        }}
        onComplete={submit}
        error={error ? t(error.key, error.vars) : false}
      />
    </StartFrame>
  );
}
