import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AppMark, Button, PhoneField } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { StartFrame } from "./parts.jsx";

/**
 * Login: the app's name and the mobile number. Next opens the OTP screen with the number, and
 * with `from` (the address that asked for the login), which the OTP screen returns to.
 */
export default function LoginPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobile, setMobile] = useState(() => location.state?.mobile ?? "");
  const from = location.state?.from;
  const ready = mobile.length === 10;

  const next = () => {
    if (ready) navigate("/login/otp", { state: { mobile, from } });
  };

  return (
    <StartFrame
      back="/language"
      onSubmit={next}
      footer={
        <Button type="submit" icon={ArrowRight} iconAfter full disabled={!ready}>
          {t("action.next")}
        </Button>
      }
      below={
        <Link
          to="/signup"
          className="mt-[4px] flex h-[48px] items-center justify-center text-strong text-ink underline underline-offset-4"
        >
          {t("start.newAccount")}
        </Link>
      }
    >
      <AppMark size={72} />
      <h1 className="m-0 mt-[20px] text-title">{t("app.name")}</h1>
      <p className="m-0 mt-[2px] text-body text-ink-2">{t("app.tagline")}</p>
      <div aria-hidden="true" className="h-[40px] flex-none" />
      <PhoneField value={mobile} onChange={setMobile} label={t("start.mobile")} />
    </StartFrame>
  );
}
