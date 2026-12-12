import { lazy, Suspense, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { BrandHeader, BrandHero } from "@/components/ts/m/MBrand.jsx";
import { FONT } from "@/components/ts/tokens.js";
import MobileAccountMenu from "@/features/account/MobileAccountMenu.jsx";
import { HotwordPill, LangGlobe } from "@/features/account/ScreenLangSelect.jsx";
import ShellHandsFree, { useShellAttach } from "@/features/voice/ShellVoice.jsx";
import { useT } from "@/i18n/index.jsx";
import { sectionAt, useSections } from "@/session/sections.js";
import { ColumnHostContext } from "./columnHost.js";
import MobileFrame from "./MobileFrame.jsx";
import { useIdentity } from "./useIdentity.js";

const VoiceOverlay = lazy(() => import("@/features/voice/mobile/VoiceOverlay.jsx"));

export { useColumnHost } from "./columnHost.js";

// en-imran-menu / en-raju-jobs: the dark phone column (width and height come from the frame and the viewport).
const COLUMN = {
  width: "100%",
  height: "100dvh",
  boxSizing: "border-box",
  background: "var(--shell)",
  display: "flex",
  flexDirection: "column",
  fontFamily: FONT,
  color: "var(--ink)",
  position: "relative",
  // clip, not hidden: focus inside a sheet that is still sliding up must not scroll the column
  overflow: "clip",
};
// --pt is the drawn top padding; kk-safe-top adds the notch inset to it.
const HEADER = {
  padding: "8px 16px 10px",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  background: "var(--bar-bg)",
  color: "#ffffff",
  "--pt": "8px",
};
const WHO = { flex: "1", minWidth: "0", display: "flex", flexDirection: "column" };
const NAME = {
  fontSize: "17px",
  fontWeight: "600",
  lineHeight: "22px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
// One 44px round button as the top bar draws it: the avatar, wrapping the 40px round letter or photo.
const AVATAR_BUTTON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
  width: "44px",
  height: "44px",
  padding: "0",
  borderRadius: "999px",
  background: "transparent",
  color: "var(--ink)",
  border: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
// The bottom tab bar (home.mob): pill tabs, each at least 44px tall.
const TABBAR = {
  display: "flex",
  gap: "4px",
  padding: "5px",
  margin: "8px 12px calc(8px + env(safe-area-inset-bottom))",
  background: "var(--card)",
  border: "1px solid var(--line-a)",
  borderRadius: "999px",
  boxShadow: "var(--sh-1)",
};
const TAB = {
  flex: "1",
  minWidth: "0",
  minHeight: "44px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 4px",
  boxSizing: "border-box",
  borderRadius: "999px",
  // Long Tamil, Kannada and Bengali names wrap to a second line (the pill is 44px tall, so two lines fit) instead of
  // being cut with an ellipsis; the font shrinks a little on the narrowest phones.
  fontSize: "clamp(11px, 3.3vw, 13px)",
  lineHeight: "15px",
  textAlign: "center",
  overflowWrap: "break-word",
  fontWeight: "600",
  textDecoration: "none",
  overflow: "hidden",
  color: "var(--muted)",
};
const TAB_ON = { ...TAB, background: "var(--neem)", color: "var(--neem-ink)" };
const SUB = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  minWidth: "0",
  color: "var(--on-shell-muted)",
  fontSize: "13px",
  lineHeight: "18px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
const SHEET = {
  flex: "1",
  minHeight: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
};

/** The body region with the page's own padding and gap (overflow-y comes from kk-scroll). */
function bodyStyle({ padding, gap }) {
  return {
    flex: "1",
    minHeight: "0",
    overflow: "hidden",
    padding,
    display: "flex",
    flexDirection: "column",
    gap,
  };
}

/**
 * The signed-in top bar (one pattern for every phone page): name over the trade or shop line, the
 * hands-free pill (only while listening), the language globe and the avatar, which opens the
 * account menu. Owns the phone account menu.
 */
function AppHeader() {
  const me = useIdentity();
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const avatarRef = useRef(null);

  return (
    <>
      <header className="kk-safe-top" style={HEADER}>
        <div style={WHO}>
          <div style={NAME}>{me.name}</div>
          <div style={SUB}>
            <Icon name={me.sub.icon} size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{me.sub.text}</span>
          </div>
        </div>
        <ShellHandsFree compact />
        <HotwordPill compact />
        <LangGlobe />
        <button
          ref={avatarRef}
          type="button"
          aria-label={t("shell.accountMenu")}
          title={t("shell.accountMenu")}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          style={AVATAR_BUTTON}
        >
          <Avatar name={me.name} photo={me.photo} phone={me.phone} size={40} />
        </button>
      </header>
      <MobileAccountMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        returnFocusRef={avatarRef}
      />
    </>
  );
}

/** The bottom tab bar: the sections the web nav shows, as pill tabs. */
function TabBar() {
  const t = useT();
  const { pathname } = useLocation();
  const here = sectionAt(pathname);
  const tabs = useSections().filter((item) => item.nav);
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={t("shell.main")} style={TABBAR}>
      {tabs.map((item) => {
        const current = item.key === here;
        return (
          <Link
            key={item.key}
            to={item.to}
            aria-current={current ? "page" : undefined}
            style={current ? TAB_ON : TAB}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The phone-width page (ARCHITECTURE 3.4): the frame, the dark column, the header ("app" for
 * signed-in pages, "brand" for start pages), the white sheet whose body scrolls, the page's
 * pinned footer, the voice overlay and the page's own overlay. `body` is the artboard's body
 * padding and gap, verbatim. With `onSubmit` the body is a form (Enter submits).
 */
export default function MobileShell({
  header = "app",
  body,
  footer = null,
  overlay = null,
  bodyRef,
  onSubmit,
  children,
}) {
  const [column, setColumn] = useState(null);
  useShellAttach(header === "app"); // the signed-in pages: hands-free listens here with or without a dock
  const Body = onSubmit ? "form" : "main";
  const formProps = onSubmit
    ? {
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          onSubmit(event);
        },
      }
    : {};

  return (
    <MobileFrame>
      <ColumnHostContext.Provider value={column}>
        <div ref={setColumn} style={COLUMN}>
          {header === "app" ? <AppHeader /> : header === "hero" ? <BrandHero /> : <BrandHeader />}
          <div style={SHEET}>
            <Body ref={bodyRef} className="kk-scroll" style={bodyStyle(body)} {...formProps}>
              {children}
            </Body>
            {footer}
          </div>
          {header === "app" ? <TabBar /> : null}
          {header === "app" ? (
            <Suspense fallback={null}>
              <VoiceOverlay />
            </Suspense>
          ) : null}
          {overlay}
        </div>
      </ColumnHostContext.Provider>
    </MobileFrame>
  );
}
