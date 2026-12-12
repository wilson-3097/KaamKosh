// The code of a number comes only from the server's /api/login/otp reply (never made here). A reply fills the boxes
// (`onCode`); a new number that the server just gave an account is logged in with its code (`onCreated`). A 404 means the
// server keeps the code hidden (or has no such account): this draws "type your code" and the person types it.
import { useEffect, useRef, useState } from "react";
import { api } from "@/api/index.js";
import { useLang, useT } from "@/i18n/index.jsx";

const LINE = { margin: "0", fontSize: "14px", lineHeight: "1.4", color: "var(--muted)" };
const RETRY = {
  alignSelf: "flex-start",
  minHeight: "44px",
  fontWeight: "600",
  color: "var(--neem-text)",
};

/** LoginOtpHint({ mobile, reloadKey, onCode, onCreated }): the status line under the code boxes. */
export default function LoginOtpHint({ mobile, reloadKey = 0, onCode, onCreated }) {
  const t = useT();
  const { setLang } = useLang();
  const [state, setState] = useState({ key: "", status: "loading" });
  const [retry, setRetry] = useState(0);
  const callbacks = useRef({ onCode, onCreated });
  callbacks.current = { onCode, onCreated };
  const key = `${mobile}:${reloadKey}:${retry}`;

  useEffect(() => {
    let live = true;
    api
      .loginOtp({ mobile })
      .then((r) => {
        if (!live) return;
        setState({ key, status: "filled" });
        callbacks.current.onCode?.(String(r.otp));
        if (r.created) {
          setLang("en"); // a fresh account starts in English; the person can change it in the account menu
          callbacks.current.onCreated?.(String(r.otp));
        }
      })
      .catch((e) => {
        if (live) setState({ key, status: e?.code === "not_found" ? "hidden" : "failed" });
      });
    return () => {
      live = false;
    };
  }, [mobile, key, setLang]);

  const status = state.key === key ? state.status : "loading";
  if (status === "failed")
    return (
      <div role="status" style={{ display: "flex", flexDirection: "column" }}>
        <p style={{ ...LINE, color: "var(--ink)" }}>{t("err.notLoaded")}</p>
        <button
          type="button"
          className="kk-btn-reset"
          style={RETRY}
          onClick={() => setRetry((n) => n + 1)}
        >
          {t("action.retry")}
        </button>
      </div>
    );
  return (
    <p role="status" aria-busy={status === "loading" ? "true" : undefined} style={LINE}>
      {t(
        status === "loading"
          ? "r3.login.getting"
          : status === "filled"
            ? "r3.login.filled"
            : "r3.login.typeIt",
      )}
    </p>
  );
}
