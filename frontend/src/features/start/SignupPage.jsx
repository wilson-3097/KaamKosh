import { ArrowRight } from "lucide-react";
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { Button, Field, PhoneField } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { ErrorLine, errorWords, StartFrame, TakenLine } from "./parts.jsx";

/** Sign-up, step 1: a name and any ten digits. Next asks the API for the test OTP. */
export default function SignupPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState(() => location.state?.name ?? "");
  const [mobile, setMobile] = useState(() => location.state?.mobile ?? "");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const ready = name.trim() !== "" && mobile.length === 10;

  const next = async () => {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const { otp } = await api.signup({ mobile, name: name.trim() });
      navigate("/signup/otp", { state: { name: name.trim(), mobile, otp } });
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
      onSubmit={next}
      className="gap-[20px]"
      footer={
        <Button
          type="submit"
          icon={ArrowRight}
          iconAfter
          full
          disabled={busy || !ready}
          aria-busy={busy ? true : undefined}
        >
          {t("action.next")}
        </Button>
      }
    >
      <h1 className="m-0 text-title">{t("start.newAccount")}</h1>
      <Field
        big
        label={t("start.name")}
        value={name}
        // The server refuses a longer name (400).
        maxLength={40}
        autoComplete="name"
        enterKeyHint="next"
        onChange={(event) => {
          setName(event.target.value);
          setError(null);
        }}
      />
      <div className="flex flex-col gap-[8px]">
        <PhoneField
          value={mobile}
          onChange={(digits) => {
            setMobile(digits);
            setError(null);
          }}
          label={t("start.mobile")}
          hint={t("start.anyDigits")}
        />
        {error?.key === "start.taken" ? (
          <TakenLine mobile={mobile} className="px-[4px]" />
        ) : (
          <ErrorLine className="px-[4px]">{error ? t(error.key, error.vars) : null}</ErrorLine>
        )}
      </div>
    </StartFrame>
  );
}
