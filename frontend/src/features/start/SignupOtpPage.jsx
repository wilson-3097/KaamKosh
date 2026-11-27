import { Lock } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { OtpEntry, StartFrame } from "./parts.jsx";

/**
 * Sign-up, step 2: the test OTP the API returned is shown in the amber box and typed below it.
 * The API checks it for real at the last step; here it is only compared with what is shown.
 */
export default function SignupOtpPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { name, mobile, otp: sent } = location.state ?? {};
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(null);

  if (!name || !mobile || !sent) return <Navigate to="/signup" replace />;

  const submit = (digits = otp) => {
    if (digits.length !== 4) return;
    if (digits !== sent) {
      setError("start.wrongOtp");
      return;
    }
    navigate("/signup/team", { state: { name, mobile, otp: sent } });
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
      <div className="mt-[16px] flex items-center gap-[10px] rounded-card bg-wait-tint px-[16px] py-[14px] text-body text-wait">
        <Lock aria-hidden="true" size={22} className="flex-none" />
        <div>
          {t("start.testOtp")} <span className="tabular font-semibold">{sent}</span>
        </div>
      </div>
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
