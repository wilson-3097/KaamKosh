import { LogOut, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar, Button } from "@/components/kk";
import { LANG_NAMES, LANGS, useLang, usePick, useT } from "@/i18n/index.jsx";
import { cn } from "@/lib/utils.js";
import { useSession } from "@/session/index.jsx";

/** The 48px avatar and the name. `titleId` lets a sheet or menu name itself by it. */
export function AccountIdentity({ titleId }) {
  const { me } = useSession();
  const pick = usePick();
  const name = pick.field(me?.user, "name");
  return (
    <div className="flex items-center gap-[12px]">
      <Avatar name={name} size={48} tone="ink" />
      <div id={titleId} className="min-w-0 flex-1 text-heading font-semibold">
        {name}
      </div>
    </div>
  );
}

/** The team code (team owner only), the five-language switch and Log out. */
export function AccountControls({ onDone }) {
  const { me, logout } = useSession();
  const { lang, setLang } = useLang();
  const t = useT();
  const navigate = useNavigate();
  const teamCode = me?.user?.role === "manager" ? me?.shop?.team_code : null;

  async function leave() {
    await logout();
    onDone?.();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex flex-col gap-[12px]">
      {teamCode ? (
        <div className="flex h-[56px] items-center gap-[12px] rounded-card bg-sunken px-[16px]">
          <Users aria-hidden="true" size={22} className="flex-none text-ink-2" />
          <span className="min-w-0 flex-1 text-body text-ink-2">{t("shell.teamCode")}</span>
          <span className="tabular text-strong font-semibold">{teamCode}</span>
        </div>
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: a five-button switch, not a form fieldset */}
      <div
        role="group"
        aria-label={t("shell.language")}
        // Five in a row; on a screen under 340px wide, three and two.
        className="grid min-h-[56px] grid-cols-3 gap-[2px] rounded-[28px] bg-sunken p-[4px] min-[340px]:grid-cols-5"
      >
        {LANGS.map((code) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={lang === code}
            onClick={() => {
              if (lang !== code) setLang(code);
            }}
            className={cn(
              "flex h-[48px] items-center justify-center rounded-[24px] px-[2px] text-small font-semibold",
              lang === code ? "bg-ink text-white" : "text-ink",
            )}
          >
            {LANG_NAMES[code]}
          </button>
        ))}
      </div>
      <Button variant="outline" size="main" icon={LogOut} iconSize={22} full onClick={leave}>
        {t("action.logout")}
      </Button>
    </div>
  );
}
