import { ArrowRight, Check, User, Users } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { Button, Field } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { cn } from "@/lib/utils.js";
import { useSession } from "@/session/index.jsx";
import { ErrorLine, errorKey, StartFrame } from "./parts.jsx";

const KINDS = [
  { kind: "solo", icon: User, label: "start.alone" },
  { kind: "team", icon: Users, label: "start.team" },
];

/**
 * Sign-up, step 3: alone or with a team. A teammate types the team code; a team without a code is
 * a new team. Next opens the account and the session in one call.
 */
export default function SignupTeamPage() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { adopt } = useSession();
  const { name, mobile, otp } = location.state ?? {};
  const [kind, setKind] = useState("solo");
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  if (!name || !mobile || !otp) return <Navigate to="/signup" replace />;

  const wrongCode = error === "start.wrongTeamCode";

  const next = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const teamCode = kind === "team" ? code.trim() : "";
      const response = await api.signupVerify({
        mobile,
        otp,
        kind,
        team_code: teamCode || undefined,
      });
      adopt(response);
      navigate("/jobs", { replace: true });
    } catch (failure) {
      setError(failure?.code === "not_found" ? "start.wrongTeamCode" : errorKey(failure));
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
          disabled={busy}
          aria-busy={busy ? true : undefined}
        >
          {t("action.next")}
        </Button>
      }
    >
      {KINDS.map(({ kind: value, icon: Icon, label }) => {
        const selected = kind === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              setKind(value);
              setError(null);
            }}
            className={cn(
              "flex min-h-[72px] w-full flex-none items-center gap-[14px] rounded-card bg-surface px-[20px]",
              "text-left text-strong text-ink",
              selected ? "border-2 border-ink" : "border-[1.5px] border-line-strong",
            )}
          >
            <Icon aria-hidden="true" size={24} className="flex-none" />
            <span className="min-w-0 flex-1">{t(label)}</span>
            {selected ? <Check aria-hidden="true" size={24} className="flex-none" /> : null}
          </button>
        );
      })}
      {kind === "team" ? (
        <>
          <div aria-hidden="true" className="h-[8px] flex-none" />
          <div className="flex flex-col gap-[8px]">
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
            <ErrorLine className="px-[4px]">{wrongCode ? t(error) : null}</ErrorLine>
          </div>
        </>
      ) : null}
      {error && !wrongCode ? <ErrorLine className="mt-[4px] px-[4px]">{t(error)}</ErrorLine> : null}
    </StartFrame>
  );
}
