// The login frame of the web and the phone (LoginFrame). Every style is copied from the artboards' generated JSX.
import { Link, useLocation } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { FONT } from "@/components/ts/tokens.js";
import { WBrandMark } from "@/components/ts/w/WBrand.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import BrowserNote from "../BrowserNote.jsx";
import { LoginStory, Underlined } from "../LoginStory.tsx";

// ---------------------------------------------------------------- LoginFrame (the R3 login, web and phone)

const L_PAGE = {
  minHeight: "100dvh",
  background: "var(--paper)",
  color: "var(--ink)",
  fontFamily: FONT,
  display: "flex",
  flexDirection: "column",
};
const L_BAR = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flex: "none",
};
const L_GLOBE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  minHeight: "44px",
  padding: "0 10px",
  borderRadius: "12px",
  color: "var(--ink)",
  fontSize: "14px",
  fontWeight: "600",
  textDecoration: "none",
};
const L_PANEL = { background: "var(--paper-2)", display: "flex", flexDirection: "column" };
const L_HEAD = {
  margin: "0",
  fontFamily: "var(--font-display)",
  fontWeight: "700",
  letterSpacing: "-0.02em",
  lineHeight: "1.05",
};

/**
 * LoginFrame({ variant, children }): the R3 login page. "web" is the grey left panel (the story, the three steps, the
 * Chrome note) and the right pane that holds the 440px card (`children`); "mobile" a compact grey band over the card.
 */
export function LoginFrame({ variant, children }) {
  const t = useT();
  const { lang } = useLang();
  const { state } = useLocation();
  const web = variant === "web";
  const brand = <WBrandMark size={36} label={t("brand.name")} />;
  const globe = (
    <Link
      to="/language"
      state={state}
      style={L_GLOBE}
      aria-label={`${t("r3.login.language")}: ${lang.toUpperCase()}`}
    >
      <Icon name="globe" size={18} stroke="currentColor" strokeWidth={1.8} />
      {lang.toUpperCase()}
    </Link>
  );
  const title = (size) => (
    <h1 style={{ ...L_HEAD, fontSize: size }}>
      {t("r3.login.hero1")}
      <br />
      <Underlined>{t("r3.login.hero2")}</Underlined>
    </h1>
  );
  if (!web)
    return (
      <div style={L_PAGE}>
        <header style={{ ...L_BAR, padding: "6px 12px 6px 20px" }}>
          {brand}
          {globe}
        </header>
        <section style={{ ...L_PANEL, padding: "20px 20px 18px" }}>
          {title("34px")}
          <LoginStory variant="mobile" />
        </section>
        <main style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
          {children}
          <BrowserNote />
        </main>
      </div>
    );
  return (
    <div style={L_PAGE}>
      <header style={{ ...L_BAR, height: "64px", padding: "0 32px" }}>
        {brand}
        {globe}
      </header>
      <div style={{ flex: "1", display: "grid", gridTemplateColumns: "420px 1fr", minHeight: "0" }}>
        <section style={{ ...L_PANEL, padding: "36px 44px 28px", gap: "16px" }}>
          <div>{title("50px")}</div>
          <LoginStory variant="web" />
          <div style={{ marginTop: "auto", maxWidth: "340px" }}>
            <BrowserNote variant="web" />
          </div>
        </section>
        <main
          style={{
            padding: "36px 40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: "440px", display: "flex", flexDirection: "column", gap: "18px" }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
