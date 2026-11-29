import { lazy, Suspense, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { BrandHeader, BrandHero } from "@/components/ts/m/MBrand.jsx";
import { FONT } from "@/components/ts/tokens.js";
import MobileAccountMenu from "@/features/account/MobileAccountMenu.jsx";
import { useT } from "@/i18n/index.jsx";
import { initial } from "@/lib/format.js";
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
  padding: "14px 20px 16px",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  color: "#ffffff",
  "--pt": "14px",
};
const HEADER_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const NAME = { flex: "1", minWidth: "0", fontSize: "20px", fontWeight: "600" };
// The same string on a link (en-imran-jobs) and on a button (en-imran-hisaab).
const PILL = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "48px",
  padding: "0 16px",
  boxSizing: "border-box",
  borderRadius: "999px",
  background: "var(--shell-raised)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "500",
  textDecoration: "none",
  cursor: "pointer",
};
// en-raju-jobs: the avatar is a <button> as drawn there, so no kk-btn-reset.
const AVATAR_BUTTON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "48px",
  height: "48px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--ink)",
  border: "0",
  fontFamily: "inherit",
  fontSize: "18px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
};
const SUB = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--on-shell-muted)",
  fontSize: "16px",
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
 * The signed-in header (en-imran-menu, en-raju-jobs, en-meena-home): name, the Hisaab or My work
 * pill, the account button, and the trade or shop line. Owns the phone account menu.
 */
function AppHeader() {
  const t = useT();
  const { pathname } = useLocation();
  const sections = useSections();
  const me = useIdentity();
  const [menuOpen, setMenuOpen] = useState(false);
  const avatarRef = useRef(null);
  const pillKey = me.role === "technician" ? "mywork" : "hisaab";
  const pill = sections.find((item) => item.key === pillKey) ?? null;
  const onPillPage =
    pill !== null &&
    (sectionAt(pathname) === pill.key || (pill.key === "hisaab" && sectionAt(pathname) === "ask"));

  return (
    <>
      <header className="kk-safe-top" style={HEADER}>
        <div style={HEADER_ROW}>
          <div style={NAME}>{me.name}</div>
          {pill && onPillPage ? (
            <button type="button" aria-current="page" style={PILL}>
              <Icon name={pill.icon} size={20} stroke="#ffffff" strokeWidth={1.75} />
              {t(pill.label)}
            </button>
          ) : null}
          {pill && !onPillPage ? (
            <Link to={pill.to} className="kk-hover-dark" style={PILL}>
              <Icon name={pill.icon} size={20} stroke="#ffffff" strokeWidth={1.75} />
              {t(pill.label)}
            </Link>
          ) : null}
          <button
            ref={avatarRef}
            type="button"
            aria-label={t("shell.accountMenu")}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            style={AVATAR_BUTTON}
          >
            {initial(me.name)}
          </button>
        </div>
        <div style={SUB}>
          <Icon name={me.sub.icon} size={18} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {me.sub.text}
        </div>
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
