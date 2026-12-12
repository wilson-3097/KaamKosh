// /language (before login) and /settings/language (signed in) on a wide screen: the five options on the left, the
// live preview on the right. One tap applies the language; there is no Save. Signed out, a link goes on to log in.
import { Link, useLocation } from "react-router-dom";
import { WBackLink } from "@/components/ts/w/WBackLink.jsx";
import { WBrandMark } from "@/components/ts/w/WBrand.jsx";
import { useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { LanguageOptions, LanguagePreview } from "../LanguageChoice.jsx";

const H1 = {
  margin: "10px 0 0",
  fontFamily: "var(--font-display)",
  fontSize: "var(--t48)",
  lineHeight: 1.05,
  letterSpacing: "-0.02em",
};

/** WebLanguage({ signedIn }): inside the web shell when signed in, else on a plain page with the brand. */
export default function WebLanguage({ signedIn = false }) {
  const t = useT();
  const { state } = useLocation();
  const body = (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0,440px) minmax(0,1fr)",
        gap: "48px",
        padding: "36px 40px 32px",
        boxSizing: "border-box",
      }}
    >
      <section>
        {signedIn ? (
          <WBackLink to="/jobs">{t("r3.language.settings")}</WBackLink>
        ) : (
          <Link
            to="/login"
            state={state}
            style={{ color: "var(--primary-text)", fontWeight: 600, fontSize: "14px" }}
          >
            {t("r3.language.continue")}
          </Link>
        )}
        <h1 style={{ ...H1, marginBottom: 24 }}>{t("r3.language.title")}</h1>
        <LanguageOptions />
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <LanguagePreview />
      </section>
    </div>
  );
  if (signedIn) return <WebShell>{body}</WebShell>;
  return (
    <div style={{ minHeight: "100dvh", background: "var(--paper)", color: "var(--ink)" }}>
      <header style={{ padding: "16px 40px" }}>
        <WBrandMark size={36} label={t("brand.name")} />
      </header>
      {body}
    </div>
  );
}
