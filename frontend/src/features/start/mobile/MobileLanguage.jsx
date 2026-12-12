// /language (before login) and /settings/language (signed in) on a phone: the live preview on top, the five options
// below. One tap applies the language; there is no Save. Signed out, a link goes on to log in.
import { Link, useLocation } from "react-router-dom";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { LanguageOptions, LanguagePreview } from "../LanguageChoice.jsx";

const BODY = { padding: "14px 16px 20px", gap: "14px" };

/** MobileLanguage({ signedIn }): inside the phone shell when signed in, else on a plain page. */
export default function MobileLanguage({ signedIn = false }) {
  const t = useT();
  const { state } = useLocation();
  const content = (
    <>
      {signedIn ? (
        <MBackLink to="/jobs">{t("r3.language.settings")}</MBackLink>
      ) : (
        <Link
          to="/login"
          state={state}
          style={{ color: "var(--primary-text)", fontWeight: 600, fontSize: "15px" }}
        >
          {t("r3.language.continue")}
        </Link>
      )}
      <h1
        style={{
          margin: 0,
          fontFamily: "var(--font-display)",
          fontSize: "var(--t26)",
          lineHeight: 1.1,
        }}
      >
        {t("r3.language.title")}
      </h1>
      <LanguagePreview compact />
      <LanguageOptions compact />
    </>
  );
  if (signedIn) return <MobileShell body={BODY}>{content}</MobileShell>;
  return (
    <div
      style={{
        minHeight: "100dvh",
        boxSizing: "border-box",
        background: "var(--paper)",
        color: "var(--ink)",
        display: "flex",
        flexDirection: "column",
        gap: BODY.gap,
        padding: BODY.padding,
      }}
    >
      {content}
    </div>
  );
}
