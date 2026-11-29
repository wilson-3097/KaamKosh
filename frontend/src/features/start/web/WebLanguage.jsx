// /language on a wide screen (not drawn): the auth hero and a login-sized card with the two
// languages as full-width secondary buttons. Built only from the auth parts and the web kit.
import { useNavigate } from "react-router-dom";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import { AuthPage } from "./AuthPage.jsx";
import { CardHeading } from "./parts.jsx";

const LANGUAGES = ["hi", "en"];

/** Choose the screen language, then log in. */
export default function WebLanguage() {
  const t = useT();
  const navigate = useNavigate();
  const { setLang } = useLang();
  return (
    <AuthPage>
      <CardHeading title={t("lang.choose")} />
      {LANGUAGES.map((code) => (
        <WButton
          key={code}
          lang={code}
          style={{ width: "100%" }}
          onClick={() => {
            setLang(code);
            navigate("/login");
          }}
        >
          {t(`lang.${code}.name`)}
        </WButton>
      ))}
    </AuthPage>
  );
}
