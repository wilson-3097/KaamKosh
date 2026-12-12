// The "Try a demo role" strip of the login screens: one tap logs in as a published demo person through
// the normal session login, then goes where a normal login goes. Three chips with the person's avatar,
// on the light page under the card.
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import { DEMO_ROLES } from "./demoRoles.js";
import { afterLogin, errorWords } from "./logic.js";

// Thin ink-grey branches that draw in once; the global reduced-motion rule drops the animation, leaving them drawn.
const TREE_CSS = `.kk-tree path{fill:none;stroke:var(--muted);stroke-width:1.5;vector-effect:non-scaling-stroke;stroke-dasharray:1000;animation:kk-tree-draw .7s var(--ease, ease-out) .15s backwards}
@keyframes kk-tree-draw{from{stroke-dashoffset:1000}to{stroke-dashoffset:0}}`;

/** DemoRoles(): the demo chips. */
export default function DemoRoles() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useSession();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);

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
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        color: "var(--ink)",
      }}
    >
      <style>{TREE_CSS}</style>
      <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--muted)" }}>
        {t("start.demo.title")}
      </span>
      <svg
        aria-hidden="true"
        className="kk-tree"
        viewBox="0 0 300 28"
        preserveAspectRatio="none"
        style={{ width: "100%", height: "28px", display: "block" }}
      >
        {/* trunk, the bar, then a drop onto the middle of each of the three columns */}
        {["M150 0V14", "M50 14H250", "M50 14V28", "M150 14V28", "M250 14V28"].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "8px",
          width: "100%",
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
                flexDirection: "column",
                alignItems: "center",
                gap: "6px",
                padding: "10px",
                minWidth: "0",
                minHeight: "44px",
                boxSizing: "border-box",
                background: "var(--card)",
                border: "1px solid var(--rule)",
                borderRadius: "var(--r-m)",
                opacity: busyId !== null && !busy ? 0.55 : 1,
                cursor: busyId !== null ? "default" : "pointer",
              }}
            >
              <Avatar name={name} phone={demo.mobile} size={36} />
              <span
                style={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: "0",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "20px" }}>
                  {busy ? "…" : name}
                </span>
                <span style={{ fontSize: "12px", lineHeight: "16px", color: "var(--muted)" }}>
                  {demo.trade ? `${role} · ${t(`trade.${demo.trade}`)}` : role}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <div
          role="alert"
          style={{ marginTop: "10px", fontSize: "13px", color: "var(--danger-text)" }}
        >
          {t(error.key, error.vars)}
        </div>
      ) : null}
    </section>
  );
}
