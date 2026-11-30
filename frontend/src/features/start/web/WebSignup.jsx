// web-signup: the three sign-up steps on one card with a stepper. Step 3 is drawn; steps 1 and 2 are
// built from the same parts (the phone's signup-name and signup-otp words). The steps pass
// `{ name, mobile, otp }` to each other in router state, as the phone does.

import { useId, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { mobileDigits } from "@/components/ts/m/MField.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";
import { rememberMobile } from "@/lib/device.js";
import { groupMobile } from "@/lib/format.js";
import { writeStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import BrowserNote from "../BrowserNote.jsx";
import LanguageChoice from "../LanguageChoice.jsx";
import { errorWords, normaliseTeamCode, verifySignup } from "../logic.js";
import { AuthPage } from "./AuthPage.jsx";
import {
  ButtonRow,
  CardHeading,
  ChoiceCard,
  ChoiceRow,
  Divider,
  ErrorLine,
  FIELD_INPUT,
  Field,
  OtpFieldset,
  Question,
  Stepper,
} from "./parts.jsx";

const KINDS = [
  { id: "solo", icon: "user" },
  { id: "team", icon: "store" },
  { id: "join", icon: "users" },
];

/** The stepper of the card for the step on show. */
function steps(t, step, { name, mobile, otp }) {
  const state = (n) => (n < step ? "done" : n === step ? "current" : "upcoming");
  return [
    {
      key: "name",
      number: 1,
      state: state(1),
      title: t("w.start.step.name"),
      value: step > 1 ? `${name} · ${groupMobile(mobile)}` : null,
    },
    {
      key: "otp",
      number: 2,
      state: state(2),
      title: t("w.start.step.otp"),
      value: step > 2 ? t("w.start.step.otpValue", { otp }) : null,
    },
    {
      key: "kind",
      number: 3,
      state: state(3),
      title: t("w.start.step.kind"),
      value: t("w.start.step.kindHelp"),
    },
  ];
}

/** Step 1: a name and any ten digits; Next asks the API for the pretend OTP. */
function StepName({ t, navigate, location }) {
  const errorId = useId();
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
      navigate("/signup/otp", { state: { name: name.trim(), mobile, otp: otp ?? null } });
    } catch (failure) {
      setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <AuthPage wide label={t("w.start.signup")} onSubmit={next}>
      <CardHeading title={t("w.start.signup")} />
      <Stepper steps={steps(t, 1, { name, mobile, otp: "" })} />
      <Divider />
      <Field label={t("w.start.name")}>
        <input
          type="text"
          autoComplete="name"
          // The server refuses a longer name (400).
          maxLength={40}
          placeholder={t("w.start.namePlaceholder")}
          // biome-ignore lint/a11y/noAutofocus: the name is the first thing on the page
          autoFocus
          value={name}
          style={FIELD_INPUT}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
        />
      </Field>
      <Field
        label={t("w.start.mobile")}
        prefix="+91"
        help={t("w.start.anyDigits")}
        errorId={error ? errorId : undefined}
        invalid={error?.key === "start.taken"}
      >
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={groupMobile(mobile)}
          style={FIELD_INPUT}
          onChange={(event) => {
            setMobile(mobileDigits(event.target.value));
            setError(null);
          }}
        />
      </Field>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <span style={{ fontSize: "14px", fontWeight: "500", color: "var(--ink-muted)" }}>
          {t("w.start.language")}
        </span>
        <LanguageChoice label={t("w.start.language")} />
      </div>
      {error ? <ErrorLine id={errorId}>{t(error.key, error.vars)}</ErrorLine> : null}
      {error?.key === "start.taken" ? (
        <WButton to="/login" state={{ mobile }} size={32}>
          {t("start.login")}
        </WButton>
      ) : null}
      <ButtonRow>
        <WButton to="/login" icon="chevron-left">
          {t("action.back")}
        </WButton>
        <WButton variant="primary" type="submit" icon="chevron-right" disabled={!ready} busy={busy}>
          {t("w.start.next")}
        </WButton>
      </ButtonRow>
      <BrowserNote variant="web" />
    </AuthPage>
  );
}

/** Step 2: the pretend OTP is shown and typed below it; the server checks it at step 3. */
function StepOtp({ t, navigate, state }) {
  const { name, mobile, otp: sent } = state;
  const [otp, setOtp] = useState("");
  const [wrong, setWrong] = useState(false);

  const next = (digits = otp) => {
    if (digits.length !== 4) return;
    // `sent` is the code the API put in its reply (a demo build); without it the server checks the typed code at step 3
    if (sent && digits !== sent) {
      setWrong(true);
      return;
    }
    navigate("/signup/team", { state: { name, mobile, otp: digits } });
  };

  return (
    <AuthPage wide label={t("w.start.signup")} onSubmit={() => next()}>
      <CardHeading title={t("w.start.signup")} />
      <Stepper steps={steps(t, 2, state)} />
      <Divider />
      {sent ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <span style={{ fontSize: "14px", fontWeight: "500" }}>{t("w.start.pretendOtp")}</span>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                fontSize: "28px",
                lineHeight: "34px",
                fontWeight: "600",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {sent}
            </span>
            <WBadge tone="warning">{t("w.start.pretend")}</WBadge>
          </div>
          <span style={{ fontSize: "13px", color: "var(--ink-muted)" }}>{t("w.start.noSms")}</span>
        </div>
      ) : (
        <span style={{ fontSize: "14px", color: "var(--ink-muted)" }}>{t("start.noCode")}</span>
      )}
      <OtpFieldset
        autoFocus
        value={otp}
        invalid={wrong}
        error={wrong ? t("start.wrongOtp") : null}
        onChange={(digits) => {
          setOtp(digits);
          setWrong(false);
        }}
        onComplete={next}
      />
      <ButtonRow>
        <WButton to="/signup" state={{ name, mobile }} icon="chevron-left">
          {t("action.back")}
        </WButton>
        <WButton variant="primary" type="submit" icon="chevron-right" disabled={otp.length !== 4}>
          {t("w.start.next")}
        </WButton>
      </ButtonRow>
    </AuthPage>
  );
}

/** Step 3: alone, start a team or join one. Start opens the account and the session. */
function StepKind({ t, navigate, state }) {
  const errorId = useId();
  const { name, mobile, otp } = state;
  const { adopt } = useSession();
  const [kind, setKind] = useState("solo");
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const joining = kind === "join";
  const teamCode = joining ? normaliseTeamCode(code) : "";
  const ready = !joining || teamCode !== "";
  const wrongCode = error?.key === "start.wrongTeamCode";
  const expired = error?.key === "start.otpExpired";
  const taken = error?.key === "start.taken";

  const start = async () => {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const result = await verifySignup(api, {
      mobile,
      otp,
      kind: kind === "solo" ? "solo" : "team",
      team_code: teamCode || undefined,
    });
    if (result.ok) {
      writeStored("kk.handsFree", null); // a new account starts with hands-free off
      adopt(result.response);
      rememberMobile(mobile);
      navigate("/", { replace: true });
    } else {
      setError(result.words);
      setBusy(false);
    }
    inFlight.current = false;
  };

  const choose = (id) => () => {
    setKind(id);
    setError(null);
  };

  return (
    <AuthPage wide label={t("w.start.signup")} onSubmit={start}>
      <CardHeading title={t("w.start.signup")} />
      <Stepper steps={steps(t, 3, state)} />
      <Divider />
      <Question id="signup-kind">{t("w.start.kind.title")}</Question>
      <ChoiceRow labelledBy="signup-kind">
        {KINDS.map(({ id, icon }) => (
          <ChoiceCard
            key={id}
            icon={icon}
            title={t(`w.start.kind.${id}`)}
            help={t(`w.start.kind.${id}Help`)}
            selected={kind === id}
            onSelect={choose(id)}
          />
        ))}
      </ChoiceRow>
      {joining ? (
        <Field
          label={t("w.start.teamCode")}
          help={t("w.start.teamHelp")}
          errorId={error ? errorId : undefined}
          invalid={wrongCode}
        >
          <input
            type="text"
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t("w.start.teamCodePlaceholder")}
            value={code}
            style={FIELD_INPUT}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setError(null);
            }}
          />
        </Field>
      ) : null}
      {error ? <ErrorLine id={errorId}>{t(error.key, error.vars)}</ErrorLine> : null}
      {expired ? (
        <WButton to="/signup" state={{ name, mobile }} size={32}>
          {t("start.startAgain")}
        </WButton>
      ) : null}
      {taken ? (
        <WButton to="/login" state={{ mobile }} size={32}>
          {t("start.login")}
        </WButton>
      ) : null}
      <ButtonRow>
        <WButton to="/signup/otp" state={{ name, mobile, otp }} icon="chevron-left">
          {t("action.back")}
        </WButton>
        <WButton variant="primary" type="submit" icon="chevron-right" disabled={!ready} busy={busy}>
          {t("w.start.start")}
        </WButton>
      </ButtonRow>
    </AuthPage>
  );
}

/**
 * /signup, /signup/otp and /signup/team on a wide screen (web-signup). Props: `step` 1 | 2 | 3.
 * Steps 2 and 3 need the name, number and OTP of the step before, else the person starts again.
 */
export default function WebSignup({ step }) {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { name, mobile, otp } = location.state ?? {};
  const state = { name, mobile, otp };

  if (step === 1) return <StepName t={t} navigate={navigate} location={location} />;
  // step 2 has no code yet when the API does not put it in its reply
  if (!name || !mobile || (step > 2 && !otp)) return <Navigate to="/signup" replace />;
  if (step === 2) return <StepOtp t={t} navigate={navigate} state={state} />;
  return <StepKind t={t} navigate={navigate} state={state} />;
}
