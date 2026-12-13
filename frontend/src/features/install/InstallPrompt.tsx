import { useLocation } from "react-router-dom";
import { useT } from "@/i18n/index.jsx";
import { useInstallPrompt } from "./useInstallPrompt.ts";

const CARD = {
  position: "fixed",
  zIndex: 60,
  top: "calc(env(safe-area-inset-top, 0px) + 8px)",
  left: 12,
  right: 12,
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "var(--pad-card)",
  borderRadius: "var(--r-card)",
  background: "var(--shell-raised)",
  color: "#ffffff",
  border: "1px solid oklch(1 0 0 / 0.12)",
  boxShadow: "0 8px 24px oklch(0 0 0 / 0.35)",
  fontFamily: "inherit",
} as const;
const BTN = {
  minHeight: 48,
  minWidth: 48,
  padding: "0 16px",
  borderRadius: "var(--r-card-inner)",
  fontFamily: "inherit",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
} as const;

/** Compact top card offering to install the app. It sits under the status bar so the voice dock and nav stay clear. */
export default function InstallPrompt() {
  const t = useT();
  const { visible, install, dismiss } = useInstallPrompt();
  const { pathname } = useLocation();
  if (!visible || !/^\/(home|jobs)\/?$/.test(pathname)) return null;
  return (
    <section className="kk-install" style={CARD} aria-label={t("install.title", undefined)}>
      <img
        src="/icon-192.png"
        alt=""
        width={44}
        height={44}
        style={{ borderRadius: "var(--r-card-inner)", flex: "none" }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 600, lineHeight: "22px" }}>
          {t("install.title", undefined)}
        </div>
        <div style={{ fontSize: 13, lineHeight: "18px", color: "var(--ink-muted-dark)" }}>
          {t("install.sub", undefined)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: "none" }}>
        <button
          type="button"
          onClick={install}
          style={{ ...BTN, background: "var(--primary)", color: "#ffffff", border: "none" }}
        >
          {t("install.yes", undefined)}
        </button>
        <button
          type="button"
          onClick={dismiss}
          style={{
            ...BTN,
            background: "transparent",
            color: "var(--ink-muted-dark)",
            border: "none",
            fontWeight: 500,
          }}
        >
          {t("install.no", undefined)}
        </button>
      </div>
    </section>
  );
}
