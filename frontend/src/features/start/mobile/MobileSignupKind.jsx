// en-signup-kind / hi-signup-kind: sign-up step 3, three radio cards. Start opens the account and
// the session in one call (`verifySignup` of logic.js, which also recovers a lost answer and names
// an expired OTP). The trade is not asked (ARCHITECTURE 10.3): the server default applies.

import { useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine, MField, MTextInput } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { rememberMobile } from "@/lib/device.js";
import { writeStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import { normaliseTeamCode, verifySignup } from "../logic.js";
import { ExpiredLine, KindCard, StepMeter, TakenLine } from "./parts.jsx";

const BODY = { padding: "20px 24px", gap: "14px" };
// The three cards are flex items of the body: the group adds no box of its own.
const GROUP = { display: "contents" };
const KINDS = [
  { value: "solo", icon: "user" },
  { value: "team", icon: "store" },
  { value: "join", icon: "users" },
];

/** /signup/team: step 3 of 3. */
export default function MobileSignupKind() {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { adopt } = useSession();
  const { name, mobile, otp } = state ?? {};
  const [kind, setKind] = useState("solo");
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  if (!name || !mobile || !otp) return <Navigate to="/signup" replace />;

  const teamCode = kind === "join" ? normaliseTeamCode(code) : "";
  // Joining needs a code; a code of spaces and hyphens alone is no code.
  const ready = kind !== "join" || teamCode !== "";
  const wrongCode = error?.key === "start.wrongTeamCode";
  const taken = error?.key === "start.taken";
  const expired = error?.key === "start.otpExpired";
  const lineKey = error && !wrongCode && !taken && !expired ? error : null;

  const start = async () => {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const form = { mobile, otp, kind: kind === "solo" ? "solo" : "team" };
      if (kind === "join") form.team_code = teamCode;
      const result = await verifySignup(api, form);
      if (result.ok) {
        writeStored("kk.handsFree", null); // a new account starts with hands-free off
        const me = adopt(result.response);
        rememberMobile(mobile);
        navigate(landingFor(me), { replace: true });
        return;
      }
      setError(result.words);
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <MobileShell header="brand" body={BODY} onSubmit={start}>
      <MBackLink to="/signup/otp" state={{ name, mobile, otp }}>
        {t("action.back")}
      </MBackLink>
      <StepMeter step={3} />
      <PageTitle24 id="signup-kind-title">{t("m.start.kindTitle")}</PageTitle24>
      <div role="radiogroup" aria-labelledby="signup-kind-title" style={GROUP}>
        {KINDS.map(({ value, icon }) => (
          <KindCard
            key={value}
            name="signup-kind"
            value={value}
            icon={icon}
            title={t(`m.start.kind.${value === "solo" ? "alone" : value}`)}
            hint={t(`m.start.kind.${value === "solo" ? "alone" : value}Hint`)}
            selected={kind === value}
            onSelect={(picked) => {
              setKind(picked);
              setError(null);
            }}
          >
            {value === "join" && kind === "join" ? (
              <MField
                label={t("shell.teamCode")}
                error={wrongCode ? t("start.wrongTeamCode") : false}
              >
                <MTextInput
                  value={code}
                  maxLength={12}
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={t("m.start.teamCodePlaceholder")}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase());
                    setError(null);
                  }}
                />
              </MField>
            ) : null}
          </KindCard>
        ))}
      </div>
      {taken ? <TakenLine mobile={mobile} /> : null}
      {expired ? <ExpiredLine name={name} mobile={mobile} /> : null}
      {lineKey ? <MErrorLine>{t(lineKey.key, lineKey.vars)}</MErrorLine> : null}
      <MButton type="submit" variant="primary" size="56" busy={busy} disabled={!ready}>
        {t("m.start.start")}
      </MButton>
    </MobileShell>
  );
}
