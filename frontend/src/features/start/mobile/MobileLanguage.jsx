// /language, not drawn (ARCHITECTURE 10.2): built only from the start kit parts, in the
// login's body: the title and two full-width secondary buttons, each language in its own script.
import { useLocation, useNavigate } from "react-router-dom";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";

const BODY = { padding: "28px 24px", gap: "20px" };
const LANGS = ["hi", "en"];

/** The first screen: choose Hindi or English, then log in. */
export default function MobileLanguage() {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { setLang } = useLang();

  const choose = (code) => {
    setLang(code);
    navigate("/login", { state });
  };

  return (
    <MobileShell header="brand" body={BODY}>
      <PageTitle24>{t("m.start.languageTitle")}</PageTitle24>
      {LANGS.map((code) => (
        <MButton key={code} variant="secondary" size="56" lang={code} onClick={() => choose(code)}>
          {t(`lang.${code}.name`)}
        </MButton>
      ))}
    </MobileShell>
  );
}
