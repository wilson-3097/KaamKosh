import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { LogoGlyph } from "@/components/ts/LogoGlyph.jsx";
import { FONT } from "@/components/ts/tokens.js";
import { HotwordPill, LangGlobe } from "@/features/account/ScreenLangSelect.jsx";
import WebAccountMenu from "@/features/account/WebAccountMenu.jsx";
import ShellHandsFree, { useShellAttach } from "@/features/voice/ShellVoice.jsx";
import { useT } from "@/i18n/index.jsx";
import { sectionAt, useSections } from "@/session/sections.js";
import { ColumnHostContext } from "./columnHost.js";
import { useIdentity } from "./useIdentity.js";

const MicPermissionDialog = lazy(() => import("@/features/voice/web/MicPermissionDialog.jsx"));

// en-web-imran-menu: the dark page; the white sheet sits 12px inside it.
const ROOT = {
  minHeight: "100dvh",
  boxSizing: "border-box",
  background: "var(--shell)",
  fontFamily: FONT,
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
  position: "relative",
};
const HEADER = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "12px 20px",
  minHeight: "64px",
  padding: "8px 20px",
  boxSizing: "border-box",
  background: "var(--bar-bg)",
  color: "var(--bar-ink)",
};
const BRAND = { display: "flex", alignItems: "center", gap: "10px" };
const MARK = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "8px",
  background: "var(--primary)",
};
const WORDMARK = { fontSize: "15px", fontWeight: "600", color: "#ffffff" };
const NAV = { display: "flex", flexWrap: "wrap", gap: "4px", flex: "1" };
const NAV_CURRENT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 16px",
  borderRadius: "999px",
  boxSizing: "border-box",
  background: "var(--bar-on)",
  border: "1px solid var(--bar-on)",
  color: "var(--bar-on-ink)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
};
const NAV_OTHER = {
  ...NAV_CURRENT,
  background: "transparent",
  border: "1px solid transparent",
  color: "var(--bar-muted)",
};
const RIGHT = { display: "flex", alignItems: "center", gap: "12px" };
// The account pill: a <button> (border-box, 48px) for a team, as drawn by the manager and
// technician boards. The solo boards (en-web-imran-*) draw it as an <a> without box-sizing, so
// it is 50px with its border and the header 66px: ACCOUNT_SOLO.
const ACCOUNT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "10px",
  height: "48px",
  padding: "0 12px 0 6px",
  borderRadius: "999px",
  background: "transparent",
  border: "1px solid var(--shell-line)",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
const ACCOUNT_SOLO = { ...ACCOUNT, height: "50px" };
const ACCOUNT_TEXT = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  lineHeight: "1.2",
};
const ACCOUNT_NAME = { fontSize: "14px", fontWeight: "500", color: "#ffffff" };
const ACCOUNT_SUB = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const SHEET = {
  flex: "1",
  margin: "0 12px 12px",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "24px",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};

/**
 * The web page frame (en-web-imran-menu, en-web-meena-home, en-web-raju-jobs): brand, the
 * section nav, the language toggle, the account pill and menu, and the white sheet the page
 * fills. The whole document scrolls; nothing is sticky.
 */
export default function WebShell({ children, overlay = null }) {
  const t = useT();
  const { pathname } = useLocation();
  const sections = useSections();
  const me = useIdentity();
  const here = sectionAt(pathname);
  const [root, setRoot] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pillRef = useRef(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useShellAttach(); // hands-free listens on every signed-in screen, with or without a dock

  return (
    <ColumnHostContext.Provider value={root}>
      <div ref={setRoot} style={ROOT}>
        <header style={HEADER}>
          <div style={BRAND}>
            <span style={MARK}>
              <LogoGlyph size={24} />
            </span>
            <span style={WORDMARK}>{t("brand.name")}</span>
          </div>
          <nav aria-label={t("shell.main")} style={NAV}>
            {sections
              .filter((item) => item.nav)
              .map((item) => {
                const current = item.key === here;
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    aria-current={current ? "page" : undefined}
                    className={current ? undefined : "kk-hover-dark"}
                    style={current ? NAV_CURRENT : NAV_OTHER}
                  >
                    <Icon
                      name={item.icon}
                      size={18}
                      stroke={current ? "var(--bar-on-ink)" : "var(--bar-muted)"}
                      strokeWidth={1.75}
                    />
                    {t(item.label)}
                  </Link>
                );
              })}
          </nav>
          <div style={RIGHT}>
            <ShellHandsFree tone="dark" />
            <HotwordPill />
            <LangGlobe />
            <button
              ref={pillRef}
              type="button"
              aria-label={t("shell.accountMenu")}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="kk-hover-dark"
              onClick={() => setMenuOpen((open) => !open)}
              style={me.solo ? ACCOUNT_SOLO : ACCOUNT}
            >
              <Avatar name={me.name} photo={me.photo} phone={me.phone} size={36} />
              <span style={ACCOUNT_TEXT}>
                <span style={ACCOUNT_NAME}>{me.name}</span>
                <span style={ACCOUNT_SUB}>
                  <Icon
                    name={me.sub.icon}
                    size={12}
                    stroke="var(--on-shell-muted)"
                    strokeWidth={1.75}
                  />
                  {me.sub.text}
                </span>
              </span>
            </button>
          </div>
        </header>
        <main style={SHEET}>{children}</main>
        <WebAccountMenu open={menuOpen} onClose={closeMenu} anchorRef={pillRef} />
        <Suspense fallback={null}>
          <MicPermissionDialog />
        </Suspense>
        {overlay}
      </div>
    </ColumnHostContext.Provider>
  );
}
