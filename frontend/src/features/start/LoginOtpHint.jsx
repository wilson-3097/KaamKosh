// No SMS is sent, so the OTP of a number is shown on its own login screen: "Enter this OTP to log in". The person
// still types it, and the server checks it as it checks any login. A number with no account says so and offers
// sign-up. Where the server hides the code (SHOW_OTP=false) nothing is drawn.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api/index.js";
import { useLang, useT } from "@/i18n/index.jsx";

const CARD = {
  background: "var(--primary-soft)",
  border: "1px solid var(--primary-line)",
  borderRadius: "12px",
  padding: "16px 20px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const DIGITS = {
  fontSize: "32px",
  fontWeight: "600",
  letterSpacing: "0.2em",
  fontVariantNumeric: "tabular-nums",
};
const RETRY = {
  alignSelf: "flex-start",
  minHeight: "44px",
  padding: "0",
  fontWeight: "600",
  color: "var(--primary-text)",
};
const NOTE = { margin: "0", fontSize: "14px", lineHeight: "1.4", color: "var(--ink-muted)" };

/** LoginOtpHint({ mobile, signupTo, onCreated }): the code to type for `mobile`; a number with no account gets one (the
 * server makes it) and `onCreated(otp)` is called so the screen can log in with it. */
export default function LoginOtpHint({ mobile, signupTo = "/signup", onCreated }) {
  const t = useT();
  const { setLang } = useLang();
  const [hint, setHint] = useState({ mobile: "", otp: null, none: false, failed: false });
  const current = useRef(mobile);
  current.current = mobile;
  const created = useRef(onCreated);
  created.current = onCreated;
  const load = useCallback(() => {
    const done = (next) => {
      if (current.current === mobile)
        setHint({ mobile, otp: null, none: false, failed: false, ...next });
    };
    api
      .loginOtp({ mobile })
      .then((r) => {
        done({ otp: r.otp });
        // A new number was just given an account: log it in with its code, as the person would by typing it.
        if (r.created && current.current === mobile) {
          setLang("en"); // a fresh account starts in English; the person can change it in the account menu
          created.current?.(r.otp);
        }
      })
      .catch((e) => {
        const none = e?.code === "not_found";
        done({ none, failed: !none });
      });
  }, [mobile, setLang]);
  useEffect(() => load(), [load]);
  // The card holds its place while the code is fetched (a cold server takes a few seconds), so the page does not
  // read as empty.
  if (hint.mobile !== mobile)
    return (
      <div style={CARD} role="status" aria-busy="true">
        <span style={{ ...NOTE, color: "var(--ink)", fontWeight: "600" }}>
          {t("start.otpShown")}
        </span>
        <span style={{ ...DIGITS, color: "var(--line-strong)" }} aria-hidden="true">
          ••••
        </span>
        <p style={NOTE}>{t("start.otpShownSub")}</p>
      </div>
    );
  if (hint.failed)
    return (
      <div style={CARD} role="status">
        <p style={{ ...NOTE, color: "var(--ink)" }}>{t("err.notLoaded")}</p>
        <button
          type="button"
          className="kk-btn-reset"
          style={RETRY}
          onClick={() => {
            setHint({ mobile: "", otp: null, none: false, failed: false });
            load();
          }}
        >
          {t("action.retry")}
        </button>
      </div>
    );
  if (hint.none)
    return (
      <div style={CARD} role="status">
        <p style={{ ...NOTE, color: "var(--ink)" }}>{t("start.noAccount")}</p>
        <Link to={signupTo} style={{ fontWeight: "600", color: "var(--primary-text)" }}>
          {t("w.start.signup")}
        </Link>
      </div>
    );
  if (!hint.otp) return null;
  return (
    <div style={CARD} role="status">
      <span style={{ ...NOTE, color: "var(--ink)", fontWeight: "600" }}>{t("start.otpShown")}</span>
      <span style={DIGITS} data-otp-shown="">
        {hint.otp}
      </span>
      <p style={NOTE}>{t("start.otpShownSub")}</p>
    </div>
  );
}
