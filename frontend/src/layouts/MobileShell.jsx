import { lazy, Suspense, useContext, useRef, useState } from "react";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { BrandHeader, BrandHero } from "@/components/ts/m/MBrand.jsx";
import { FONT } from "@/components/ts/tokens.js";
import MobileAccountMenu from "@/features/account/MobileAccountMenu.jsx";
import { HotwordPill, LangGlobe } from "@/features/account/ScreenLangSelect.jsx";
import ShellHandsFree, { useShellAttach } from "@/features/voice/ShellVoice.jsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { ColumnHostContext } from "./columnHost.js";
import MobileFrame from "./MobileFrame.jsx";
import MobileTabBar from "./MobileTabBar.tsx";
import "./MobileTabBar.css";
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
  // The type box takes the bar's place while the keyboard is up; a shell with no voice loop (a test) still draws the bar.
  const typing = useContext(VoiceContext)?.inputMode === "text";
  const bar = header === "app" && !typing;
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
            {/* the raised mic overlaps the sheet's last 24px: keep content out of it */}
            {bar ? <div aria-hidden="true" style={{ flex: "none", height: "24px" }} /> : null}
          </div>
          {bar ? <MobileTabBar /> : null}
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
