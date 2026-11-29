// en-login / hi-login: the mobile number and Get OTP. There is no "send OTP" call: Get OTP only
// opens the OTP page with the number (and `from`, the address that asked for the login).
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MField, MPhoneField } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useHealth } from "@/data/queries.js";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import LanguageChoice from "../LanguageChoice.jsx";

const BODY = { padding: "28px 24px", gap: "20px" };
const SPACER = { flex: "1" };
const PROMPT = {
  display: "flex",
  justifyContent: "center",
  gap: "6px",
  fontSize: "16px",
  color: "var(--ink-muted)",
};
const PROMPT_LINK = { color: "var(--primary-text)", fontWeight: "600" };

/** /login: the first of the two login steps. */
export default function MobileLogin() {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const health = useHealth();
  const [mobile, setMobile] = useState(() =>
    typeof state?.mobile === "string" ? state.mobile : "",
  );
  const ready = mobile.length === 10;
  // Sign-up is offered only when the server says it is switched on.
  const signupOffered = health.data?.features?.includes("signup") === true;

  const next = () => {
    if (ready) navigate("/login/otp", { replace: true, state: { mobile, from: state?.from } });
  };

  return (
    <MobileShell header="brand" body={BODY} onSubmit={next}>
      <PageTitle24>{t("start.login")}</PageTitle24>
      <MField label={t("m.start.mobile")}>
        <MPhoneField
          value={mobile}
          onChange={setMobile}
          placeholder={t("m.start.mobilePlaceholder")}
          // Arriving from "Change number": the keyboard goes back to the number.
          autoFocus={typeof state?.mobile === "string"}
        />
      </MField>
      <MButton type="submit" variant="primary" size="56" disabled={!ready}>
        {t("m.start.getOtp")}
      </MButton>
      <LanguageChoice label={t("m.start.language")} />
      <div style={SPACER} />
      {signupOffered ? (
        <div style={PROMPT}>
          {t("m.start.newHere")}
          <Link to="/signup" style={PROMPT_LINK}>
            {t("m.start.signup")}
          </Link>
        </div>
      ) : null}
    </MobileShell>
  );
}
