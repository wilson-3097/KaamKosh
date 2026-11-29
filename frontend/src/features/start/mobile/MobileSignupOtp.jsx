// en-signup-otp / hi-signup-otp: sign-up step 2. The OTP the sign-up call answered is shown in
// the card and typed below it; it is only compared here, the server checks it at step 3.
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MField, MTextInput } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { PretendOtpCard, StepMeter } from "./parts.jsx";

const BODY = { padding: "24px 24px", gap: "18px" };

/** /signup/otp: needs name, number and the OTP from step 1, else goes back to it. */
export default function MobileSignupOtp() {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { name, mobile, otp: sent } = state ?? {};
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);

  // `sent` is the code the API put in its reply (a demo build); without it the person types the code they were sent
  const size = sent?.length ?? 4;
  if (!name || !mobile) return <Navigate to="/signup" replace />;

  const next = () => {
    if (typed.length !== size) return;
    if (sent && typed !== sent) {
      setWrong(true);
      return;
    }
    navigate("/signup/team", { state: { name, mobile, otp: typed } });
  };

  return (
    <MobileShell header="brand" body={BODY} onSubmit={next}>
      <MBackLink to="/signup" state={{ name, mobile }}>
        {t("action.back")}
      </MBackLink>
      <StepMeter step={2} />
      <PageTitle24>{t("m.start.pretendTitle")}</PageTitle24>
      {sent ? (
        <PretendOtpCard otp={sent} />
      ) : (
        <span style={{ fontSize: "16px", color: "var(--ink-muted)" }}>{t("start.noCode")}</span>
      )}
      <MField label={t("m.start.otp")} error={wrong ? t("start.wrongOtp") : false}>
        <MTextInput
          type="tel"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={size}
          autoFocus
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value.replace(/\D/g, ""));
            setWrong(false);
          }}
        />
      </MField>
      <MButton type="submit" variant="primary" size="56" disabled={typed.length !== size}>
        {t("m.start.next")}
      </MButton>
    </MobileShell>
  );
}
