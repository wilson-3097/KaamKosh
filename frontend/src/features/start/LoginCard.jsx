// The one login card of both layouts: number, then code, then signed in, swapping in place. The code comes only from
// the server: the tap of Get code and of Resend asks /api/login/otp, and nothing else does (opening, re-rendering or
// refreshing the code step never asks). A reply with the code fills the boxes (demo); a reply that says it was sent
// by SMS leaves them empty for the person to type, and the browser may offer the code (autocomplete one-time-code,
// WebOTP). A wrong code shows its error only after a wrong entry.
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api/index.js";
import { Icon } from "@/components/ts/Icon.jsx";
import { mobileDigits } from "@/components/ts/m/MField.jsx";
import { useHealth } from "@/data/queries.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { rememberMobile } from "@/lib/device.js";
import { groupMobile, phoneLabel } from "@/lib/format.js";
import { prefersReducedMotion } from "@/lib/motion.ts";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import DemoRoles from "./DemoRoles.jsx";
import LoginOtpHint from "./LoginOtpHint.jsx";
import { afterLogin, clock, errorWords } from "./logic.js";
import { OtpBoxes } from "./OtpBoxes.tsx";
import { ErrorLine, FIELD_INPUT, Field } from "./web/parts.jsx";

const RESEND_SECONDS = 30;
const CARD = {
  width: "100%",
  boxSizing: "border-box",
  background: "var(--card)",
  borderRadius: "var(--r-m)",
  boxShadow: "var(--sh-1)",
  padding: "28px",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};
const H2 = { margin: "0", fontFamily: "var(--font-display)", fontSize: "24px", fontWeight: "600" };
const SUB = { margin: "4px 0 0", fontSize: "14px", color: "var(--muted)" };
const BUTTON = {
  height: "52px",
  border: "0",
  borderRadius: "12px",
  background: "var(--neem)",
  color: "var(--neem-ink)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  cursor: "pointer",
};
const LINK = {
  minHeight: "44px",
  padding: "0 4px",
  fontSize: "14px",
  fontWeight: "600",
  color: "var(--neem-text)",
};
const ROW = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: "8px",
};

// The words of a refusal to send that the person can act on; anything else is "could not load" with Retry.
const SEND_REFUSED = new Set(["slow_down", "otp_cap", "otp_failed"]);
// The longest wait a refused send may put on the Resend button.
const LONGEST_WAIT_S = 3600;

/** LoginCard({ atCode }): `atCode` opens it at the code step (the /login/otp address), for the number in router state. */
export default function LoginCard({ atCode = false }) {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useSession();
  const { setLang } = useLang();
  const health = useHealth();
  const signupOffered = health.data?.features?.includes("signup") === true;
  const kept = location.state?.mobile;
  const [mobile, setMobile] = useState(() => (typeof kept === "string" ? mobileDigits(kept) : ""));
  const [stage, setStage] = useState(() => (atCode && mobile.length === 10 ? "code" : "number"));
  const [otp, setOtp] = useState("");
  const [len, setLen] = useState(6);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  // Opened straight at the code step there was no tap here: nothing was asked, so Resend is open at once.
  const [left, setLeft] = useState(atCode && mobile.length === 10 ? 0 : RESEND_SECONDS);
  const [reload, setReload] = useState(0);
  const [hint, setHint] = useState("idle");
  const inFlight = useRef(false);
  const asking = useRef(false);
  const asked = useRef(0); // which request the screen is waiting for; a number change or a new tap outdates the rest
  const alive = useRef(true);
  const numberBox = useRef(null);
  const timer = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const submit = async (digits = otp, n = len) => {
    if (digits.length !== n || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const me = await login(mobile, digits);
      if (me?.created === true) setLang("en"); // a number the SMS just proved gets a new account: it starts in English
      rememberMobile(mobile);
      setStage("in");
      timer.current = setTimeout(
        () => navigate(afterLogin(location.state, landingFor(me)), { replace: true }),
        prefersReducedMotion() ? 0 : 450,
      );
    } catch (failure) {
      const words = errorWords(failure);
      setError(words);
      if (words.key === "start.wrongOtp") setOtp(""); // the boxes shake, then start over
      setBusy(false);
    } finally {
      inFlight.current = false;
    }
  };
  const latest = useRef(submit);
  latest.current = submit;

  const fill = (code, send = false) => {
    setLen(code.length);
    setOtp(code);
    setError(null);
    if (send) latest.current(code, code.length);
  };

  // The one place that asks the server for a code: only a tap calls it.
  const askCode = async () => {
    if (asking.current) return;
    asking.current = true;
    asked.current += 1;
    const mine = asked.current;
    setHint("loading");
    try {
      const reply = await api.loginOtp({ mobile });
      if (!alive.current || mine !== asked.current) return;
      const shown = reply?.otp === undefined || reply?.otp === null ? "" : String(reply.otp);
      if (shown) {
        setHint("filled");
        fill(shown);
        if (reply.created) {
          setLang("en"); // a fresh account starts in English; the person can change it in the account menu
          fill(shown, true);
        }
      } else if (reply?.sent === true) {
        const wait = Number(reply.resend_after_s);
        if (Number.isFinite(wait) && wait > 0) setLeft(Math.ceil(wait));
        setHint("sent");
      } else {
        setHint("hidden");
      }
    } catch (failure) {
      if (!alive.current || mine !== asked.current) return;
      if (failure?.code === "not_found") {
        setHint("hidden");
      } else if (SEND_REFUSED.has(failure?.code)) {
        const wait = Number(failure.retryAfter);
        setLeft(failure.code === "slow_down" && wait > 0 ? Math.min(wait, LONGEST_WAIT_S) : 0);
        setHint("refused");
        setError(errorWords(failure));
      } else {
        setLeft(0);
        setHint("failed");
      }
    } finally {
      if (mine === asked.current) asking.current = false;
    }
  };

  // The resend clock runs on the code step.
  useEffect(() => {
    if (stage !== "code" || left <= 0) return undefined;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [stage, left]);

  // WebOTP: where the browser can read the code of an SMS it is offered here.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fill` only reads refs and setters
  useEffect(() => {
    if (stage !== "code" || !("OTPCredential" in window)) return undefined;
    const abort = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: abort.signal })
      .then((c) => {
        if (c?.code && /^\d{4,8}$/.test(c.code)) fill(c.code, true);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [stage]);

  const toCode = () => {
    if (mobile.length !== 10) return;
    setOtp("");
    setError(null);
    setLeft(RESEND_SECONDS);
    setStage("code");
    askCode();
  };
  const toNumber = () => {
    asked.current += 1; // a reply still on its way is for the old number
    asking.current = false;
    setHint("idle");
    setStage("number");
    setOtp("");
    setError(null);
    setTimeout(() => numberBox.current?.focus(), 0);
  };
  const resend = () => {
    setOtp("");
    setError(null);
    setLeft(RESEND_SECONDS);
    setReload((n) => n + 1);
    askCode();
  };

  const wrong = error?.key === "start.wrongOtp";
  const words = error ? (wrong ? t("r3.login.wrong2") : t(error.key, error.vars)) : null;

  if (stage === "in")
    return (
      <div style={{ ...CARD, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <span
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            background: "var(--neem)",
            color: "var(--neem-ink)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Icon name="check" size={30} stroke="currentColor" strokeWidth={2.2} />
        </span>
        <h2 style={H2} role="status">
          {t("r3.login.signedIn")}
        </h2>
        <p style={SUB}>{t("r3.login.opening")}</p>
      </div>
    );

  return (
    <>
      <form
        noValidate
        aria-label={t("r3.login.title")}
        className="rise"
        key={stage}
        style={stage === "code" ? { ...CARD, minHeight: "306px" } : CARD}
        onSubmit={(event) => {
          event.preventDefault();
          if (stage === "number") toCode();
          else submit();
        }}
      >
        {stage === "number" ? (
          <>
            <div>
              <h2 style={H2}>{t("r3.login.phone")}</h2>
            </div>
            <Field label={t("w.start.mobile")} prefix="+91">
              <input
                ref={numberBox}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder={t("m.start.mobilePlaceholder")}
                // biome-ignore lint/a11y/noAutofocus: the number is the first thing on the page
                autoFocus
                value={groupMobile(mobile)}
                style={FIELD_INPUT}
                onChange={(event) => setMobile(mobileDigits(event.target.value))}
              />
            </Field>
            <button
              type="submit"
              style={{ ...BUTTON, opacity: mobile.length === 10 ? 1 : 0.5 }}
              disabled={mobile.length !== 10}
            >
              {t("r3.login.getCode")}
            </button>
          </>
        ) : (
          <>
            <div style={ROW}>
              <div>
                <h2 style={H2}>{t("r3.login.enterCode")}</h2>
                <p style={SUB}>{phoneLabel(mobile)}</p>
              </div>
              <button
                type="button"
                className="kk-btn-reset"
                style={{ ...LINK, width: "44px", display: "grid", placeItems: "center" }}
                aria-label={t("r3.login.change")}
                onClick={toNumber}
              >
                <Icon name="pencil" size={20} stroke="currentColor" strokeWidth={1.8} />
              </button>
            </div>
            <OtpBoxes
              key={reload}
              autoFocus
              length={len}
              value={otp}
              invalid={wrong}
              disabled={busy}
              label={(n) => t("r3.login.digit", { n })}
              onChange={(next) => {
                setOtp(next);
                setError(null);
              }}
              onComplete={submit}
            />
            <LoginOtpHint status={hint} mobile={mobile} onRetry={askCode} />
            <ErrorLine>{words}</ErrorLine>
            <button
              type="submit"
              style={{ ...BUTTON, opacity: otp.length === len && !busy ? 1 : 0.5 }}
              disabled={otp.length !== len || busy}
              aria-busy={busy ? "true" : undefined}
            >
              {t("r3.login.title")}
            </button>
            <button
              type="button"
              className="kk-btn-reset"
              style={{ ...LINK, alignSelf: "center", opacity: left > 0 ? 0.6 : 1 }}
              disabled={left > 0}
              onClick={resend}
            >
              {left > 0 ? t("r3.login.resendIn", { time: clock(left) }) : t("r3.login.resend")}
            </button>
          </>
        )}
      </form>
      {signupOffered ? (
        <p style={{ margin: "0", textAlign: "center", fontSize: "14px", color: "var(--ink-2)" }}>
          {t("w.start.newHere")}{" "}
          <Link to="/signup" style={{ fontWeight: "600", color: "var(--neem-text)" }}>
            {t("w.start.signup")}
          </Link>
        </p>
      ) : null}
      <DemoRoles />
    </>
  );
}
