// en-signup-name / hi-signup-name: sign-up step 1, a name and any ten digits. Next asks the API
// for the pretend OTP and opens step 2 with it.
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine, MField, MPhoneField, MTextInput } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import BrowserNote from "../BrowserNote.jsx";
import LanguageChoice from "../LanguageChoice.jsx";
import { errorWords } from "../logic.js";
import { StepMeter, TakenLine } from "./parts.jsx";

const BODY = { padding: "24px 24px", gap: "18px" };

/** /signup: step 1 of 3. */
export default function MobileSignupName() {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [name, setName] = useState(() => (typeof state?.name === "string" ? state.name : ""));
  const [mobile, setMobile] = useState(() =>
    typeof state?.mobile === "string" ? state.mobile : "",
  );
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const ready = name.trim() !== "" && mobile.length === 10;
  const taken = error?.key === "start.taken";
  const badNumber = error?.key === "start.badNumber";

  const next = async () => {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const { otp } = await api.signup({ mobile, name: name.trim() });
      navigate("/signup/otp", { state: { name: name.trim(), mobile, otp: otp ?? null } });
    } catch (failure) {
      setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  const clear = () => setError(null);

  return (
    <MobileShell header="brand" body={BODY} onSubmit={next}>
      <MBackLink to="/login">{t("m.start.backToLogin")}</MBackLink>
      <StepMeter step={1} />
      <PageTitle24>{t("m.start.signup")}</PageTitle24>
      <MField label={t("m.start.yourName")}>
        <MTextInput
          value={name}
          // The server refuses a longer name (400).
          maxLength={40}
          autoComplete="name"
          enterKeyHint="next"
          placeholder={t("m.start.namePlaceholder")}
          onChange={(event) => {
            setName(event.target.value);
            clear();
          }}
        />
      </MField>
      <MField
        label={t("m.start.mobile")}
        helper={t("m.start.anyDigits")}
        error={taken ? true : badNumber ? t("start.badNumber") : false}
      >
        <MPhoneField
          value={mobile}
          onChange={(digits) => {
            setMobile(digits);
            clear();
          }}
        />
      </MField>
      <MField group label={t("m.start.language")}>
        <LanguageChoice grid label={t("m.start.language")} />
      </MField>
      {taken ? <TakenLine mobile={mobile} /> : null}
      {error && !taken && !badNumber ? <MErrorLine>{t(error.key, error.vars)}</MErrorLine> : null}
      <MButton type="submit" variant="primary" size="56" busy={busy} disabled={!ready}>
        {t("m.start.next")}
      </MButton>
      <BrowserNote />
    </MobileShell>
  );
}
