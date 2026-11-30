// The "Try a demo role" strip of the login screens: one tap logs in as a published demo person through
// the normal session login, then goes where a normal login goes. `variant` "web" sits on the dark page
// under the card (pills in a row), "mobile" on the white sheet (equal tiles).
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useT } from "@/i18n/index.jsx";
import { initial } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import { DEMO_ROLES } from "./demoRoles.js";
import { afterLogin, errorWords } from "./logic.js";

const WEB = {
  ink: "var(--ink-dark)",
  muted: "var(--ink-muted-dark)",
  line: "var(--shell-line)",
  chip: "var(--shell-raised)",
  suffix: "-dark",
};
const MOBILE = {
  ink: "var(--ink)",
  muted: "var(--ink-muted)",
  line: "var(--line)",
  chip: "var(--surface-subtle)",
  suffix: "",
};

/** DemoRoles({ variant = "web" }) */
export default function DemoRoles({ variant = "web" }) {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useSession();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);
  const web = variant === "web";
  const c = web ? WEB : MOBILE;

  const enter = async (demo) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusyId(demo.id);
    setError(null);
    try {
      const me = await login(demo.mobile, demo.otp);
      navigate(afterLogin(location.state, landingFor(me)), { replace: true });
    } catch (failure) {
      setError(errorWords(failure));
      setBusyId(null);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <section
      aria-label={t("start.demo.title")}
      style={{ display: "flex", flexDirection: "column", gap: "12px", color: c.ink }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px", color: c.muted }}>
        <span style={{ flex: "1", borderTop: `1px solid ${c.line}` }} />
        <span style={{ fontSize: "13px", fontWeight: "500" }}>{t("start.demo.title")}</span>
        <span style={{ flex: "1", borderTop: `1px solid ${c.line}` }} />
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: web ? "10px" : "8px",
        }}
      >
        {DEMO_ROLES.map((demo) => {
          const name = t(`start.demo.${demo.id}`);
          const role = t(`start.demo.${demo.role}`);
          const busy = busyId === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              className="kk-btn-reset"
              disabled={busyId !== null}
              aria-busy={busy ? "true" : undefined}
              aria-label={t("start.demo.label", { name, role })}
              onClick={() => enter(demo)}
              style={{
                display: "flex",
                alignItems: "center",
                flexDirection: web ? "row" : "column",
                textAlign: web ? "left" : "center",
                gap: web ? "10px" : "6px",
                padding: web ? "8px 16px 8px 8px" : "12px 6px",
                flex: web ? "0 1 auto" : "1 1 0",
                minWidth: "0",
                boxSizing: "border-box",
                background: c.chip,
                border: `1px solid ${c.line}`,
                borderRadius: web ? "999px" : "14px",
                opacity: busyId !== null && !busy ? 0.55 : 1,
                cursor: busyId !== null ? "default" : "pointer",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  flex: "none",
                  width: "36px",
                  height: "36px",
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "15px",
                  fontWeight: "600",
                  background: `var(--${demo.tone}-soft${c.suffix})`,
                  border: `1px solid var(--${demo.tone}-line${c.suffix})`,
                  color: `var(--${demo.tone}-text${c.suffix})`,
                }}
              >
                {busy ? "…" : initial(name)}
              </span>
              <span style={{ display: "flex", flexDirection: "column", minWidth: "0" }}>
                <span style={{ fontSize: "15px", fontWeight: "500", lineHeight: "20px" }}>
                  {name}
                </span>
                <span style={{ fontSize: "12px", lineHeight: "16px", color: c.muted }}>{role}</span>
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <div
          role="alert"
          style={{ textAlign: "center", fontSize: "13px", color: `var(--danger-text${c.suffix})` }}
        >
          {t(error.key, error.vars)}
        </div>
      ) : null}
      <div style={{ textAlign: "center", fontSize: "13px", lineHeight: "18px", color: c.muted }}>
        {t(web ? "start.demo.footWeb" : "start.demo.footMobile")}
      </div>
    </section>
  );
}
