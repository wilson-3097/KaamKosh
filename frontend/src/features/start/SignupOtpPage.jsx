import { Lock } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { OtpEntry, StartFrame } from "./parts.jsx";

/**
 * Sign-up, step 2: the code is typed below. When the API returned a test OTP (a demo server), it is shown in the
 * amber box and compared here; when it did not (the public server sends the code another way), the typed code goes
 * on as it is and the API checks it for real at the last step.
 */
export default function SignupOtpPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { name, mobile, otp: sent } = location.state ?? {};
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);

  if (!name || !mobile) return <Navigate to="/signup" replace />;

  const submit = (digits = otp) => {
    if (digits.length !== 4) return;
    if (sent && digits !== sent) {
      setError("start.wrongOtp");
      return;
    }
    navigate("/signup/team", { state: { name, mobile, otp: digits } });
  };

  return (
    <StartFrame
      back="/signup"
      backState={{ name, mobile }}
      gap={32}
      onSubmit={() => submit()}
      footer={
        <Button type="submit" icon={Lock} full disabled={otp.length !== 4}>
          {t("action.start")}
        </Button>
      }
    >
      <h1 className="m-0 text-title">{t("parts.otp")}</h1>
      {sent ? (
        <div className="mt-[16px] flex items-center gap-[10px] rounded-card bg-wait-tint px-[16px] py-[14px] text-body text-wait">
          <Lock aria-hidden="true" size={22} className="flex-none" />
          <div>
            {t("start.testOtp")} <span className="tabular font-semibold">{sent}</span>
          </div>
        </div>
      ) : null}
      <OtpEntry
        className="mt-[24px]"
        value={otp}
        onChange={(next) => {
          setOtp(next);
          setError(null);
        }}
        onComplete={submit}
        error={error ? t(error) : false}
      />
    </StartFrame>
  );
}
