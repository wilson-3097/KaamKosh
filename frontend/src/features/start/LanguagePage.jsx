import { useNavigate } from "react-router-dom";
import { AppMark, Button } from "@/components/kk";
import { useLang, useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { cn } from "@/lib/utils.js";

const LANGS = ["hi", "en"];

/** The first screen: the app mark and the two languages, each written in its own script. */
export default function LanguagePage() {
  const { setLang } = useLang();
  const t = useT();
  const navigate = useNavigate();
  const wide = useIsWide();

  const choose = (code) => {
    setLang(code);
    navigate("/login");
  };

  const column = (
    <>
      <AppMark size={88} />
      <div aria-hidden="true" className={wide ? "h-[24px]" : "h-[32px]"} />
      {LANGS.map((code) => (
        <Button
          key={code}
          variant="outline"
          size="pill"
          full
          lang={code}
          onClick={() => choose(code)}
          className="border-line-strong text-heading font-semibold"
        >
          {t(`lang.${code}`)}
        </Button>
      ))}
    </>
  );

  return (
    <main
      className={cn(
        "flex min-h-dvh bg-paper text-body text-ink",
        wide ? "items-center justify-center p-[32px]" : "flex-col pt-safe",
      )}
    >
      <div
        className={cn(
          "flex flex-col items-center gap-[16px]",
          wide ? "w-full max-w-[360px]" : "flex-1 justify-center px-[20px] pb-[40px]",
        )}
      >
        {column}
      </div>
    </main>
  );
}
