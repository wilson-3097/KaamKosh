import { ArrowRight, Car, Check, User, Users, Wrench, Zap } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { Button, Field } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { cn } from "@/lib/utils.js";
import { useSession } from "@/session/index.jsx";
import {
  ErrorLine,
  ExpiredLine,
  errorWords,
  normaliseTeamCode,
  StartFrame,
  TakenLine,
} from "./parts.jsx";

const KINDS = [
  { kind: "solo", icon: User, label: "start.alone" },
  { kind: "team", icon: Users, label: "start.team" },
];

// A failure of the login tried after an old OTP that says nothing about the OTP: it is shown as
// itself (no network, wait), and Next tries again.
const PASSING = new Set(["network", "server_error", "slow_down", "in_progress"]);

// The server's three trades. The Work Passport names the trade, so the person picks it.
const TRADES = [
  { trade: "vehicle", icon: Car },
  { trade: "electrician", icon: Zap },
  { trade: "general", icon: Wrench },
];

/** One selectable row: an icon, the words, and a tick when it is the chosen one. */
function Choice({ icon: Icon, selected, onClick, tall = false, children }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex w-full flex-none items-center gap-[14px] rounded-card bg-surface px-[20px]",
        "text-left text-strong text-ink",
        tall ? "min-h-[72px]" : "min-h-[56px]",
        selected ? "border-2 border-ink" : "border-[1.5px] border-line-strong",
      )}
    >
      <Icon aria-hidden="true" size={24} className="flex-none" />
      <span className="min-w-0 flex-1">{children}</span>
      {selected ? <Check aria-hidden="true" size={24} className="flex-none" /> : null}
    </button>
  );
}

/**
 * Sign-up, step 3: alone or with a team. A teammate types the team code; a team without a code is
 * a new team. Someone alone, and someone starting a team, also says what work they do; a teammate
 * joins a shop that already has its trade. Next opens the account and the session in one call.
 * The code counts as the server reads it: spaces and hyphens are not part of it, so a code of
 * spaces alone is no code, and that is a new team.
 *
 * The OTP's digits were checked on the step before, so `bad_login` here is never a wrong OTP:
 * the OTP is too old or was replaced, or an earlier Next did open the account and its answer was
 * lost on the way. A login with the same number and OTP tells the two apart: it opens the session
 * when the account exists; otherwise the person starts again for a fresh OTP.
 */
export default function SignupTeamPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { adopt } = useSession();
  const { name, mobile, otp } = location.state ?? {};
  const [kind, setKind] = useState("solo");
  const [code, setCode] = useState("");
  const [trade, setTrade] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  if (!name || !mobile || !otp) return <Navigate to="/signup" replace />;

  const teamCode = kind === "team" ? normaliseTeamCode(code) : "";
  const needsTrade = teamCode === "";
  const ready = !needsTrade || trade !== null;
  const wrongCode = error?.key === "start.wrongTeamCode";
  const taken = error?.key === "start.taken";
  const expired = error?.key === "start.otpExpired";

  /** After `bad_login`: the account may be there already. True when the login opened it. */
  const openExisting = async () => {
    try {
      adopt(await api.login({ mobile, otp }));
      return true;
    } catch (failure) {
      setError(PASSING.has(failure?.code) ? errorWords(failure) : { key: "start.otpExpired" });
      return false;
    }
  };

  const next = async () => {
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const response = await api.signupVerify({
        mobile,
        otp,
        kind,
        team_code: teamCode || undefined,
        trade: needsTrade ? trade : undefined,
      });
      adopt(response);
      navigate("/jobs", { replace: true });
    } catch (failure) {
      if (failure?.code === "bad_login") {
        if (await openExisting()) {
          navigate("/jobs", { replace: true });
          return;
        }
      } else setError(errorWords(failure));
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <StartFrame
      back="/signup/otp"
      backState={{ name, mobile, otp }}
      onSubmit={next}
      className="gap-[12px]"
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
      {KINDS.map(({ kind: value, icon, label }) => (
        <Choice
          key={value}
          icon={icon}
          tall
          selected={kind === value}
          onClick={() => {
            setKind(value);
            setError(null);
          }}
        >
          {t(label)}
        </Choice>
      ))}
      {kind === "team" ? (
        <div className="mt-[8px] flex flex-col gap-[8px]">
          <Field
            big
            label={t("start.teamCode")}
            value={code}
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={wrongCode ? true : undefined}
            className={cn("tabular", wrongCode && "border-late focus:border-late")}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setError(null);
            }}
          />
          <ErrorLine className="items-start px-[4px]">{wrongCode ? t(error.key) : null}</ErrorLine>
        </div>
      ) : null}
      {needsTrade ? (
        // biome-ignore lint/a11y/useSemanticElements: three buttons under one label, not a form fieldset
        <div
          role="group"
          aria-labelledby="signup-trade"
          className="mt-[8px] flex flex-col gap-[8px]"
        >
          <div id="signup-trade" className="px-[4px] text-small font-semibold text-ink-2">
            {t("start.trade")}
          </div>
          {TRADES.map(({ trade: value, icon }) => (
            <Choice
              key={value}
              icon={icon}
              selected={trade === value}
              onClick={() => {
                setTrade(value);
                setError(null);
              }}
            >
              {t(`start.trade.${value}`)}
            </Choice>
          ))}
        </div>
      ) : null}
      {taken ? <TakenLine mobile={mobile} className="mt-[4px] px-[4px]" /> : null}
      {expired ? <ExpiredLine name={name} mobile={mobile} className="mt-[4px] px-[4px]" /> : null}
      {error && !wrongCode && !taken && !expired ? (
        <ErrorLine className="mt-[4px] px-[4px]">{t(error.key, error.vars)}</ErrorLine>
      ) : null}
    </StartFrame>
  );
}
