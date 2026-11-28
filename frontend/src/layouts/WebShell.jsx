import { ChevronDown } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AppMark, Avatar } from "@/components/kk";
import AccountMenu from "@/features/account/AccountMenu.jsx";
import { usePick, useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import { useSections } from "@/session/sections.js";

const TAB =
  "relative flex min-w-[48px] items-center justify-center self-stretch whitespace-nowrap px-[8px]";

/** The web frame: the 64px top bar, then the body. Pages scroll their own columns. */
export default function WebShell({ section, children }) {
  const { me } = useSession();
  const sections = useSections();
  const pick = usePick();
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const trigger = useRef(null);
  const name = pick.field(me?.user, "name");

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    trigger.current?.focus();
  }, []);

  return (
    <div className="relative flex h-dvh min-h-[640px] flex-col overflow-hidden bg-paper text-body text-ink">
      <header className="flex h-[64px] flex-none items-center gap-[40px] border-line border-b bg-surface px-[32px]">
        <div className="flex items-center gap-[10px]">
          <AppMark size={32} />
          <span className="text-strong font-semibold">{t("app.name")}</span>
        </div>
        <nav aria-label={t("shell.sections")} className="flex items-center gap-[16px] self-stretch">
          {sections.map((item) =>
            item.key === section ? (
              <Link
                key={item.key}
                to={item.to}
                aria-current="page"
                className={`${TAB} text-strong font-semibold text-ink`}
              >
                {t(item.label)}
                <span
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-[2px] bg-ink"
                />
              </Link>
            ) : (
              <Link
                key={item.key}
                to={item.to}
                className={`${TAB} text-body font-normal text-ink-2`}
              >
                {t(item.label)}
              </Link>
            ),
          )}
        </nav>
        <div className="flex-1" />
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="flex h-[48px] items-center gap-[10px]"
        >
          <Avatar name={name} size={40} tone="ink" />
          <span className="text-strong font-semibold">{name}</span>
          <ChevronDown aria-hidden="true" size={18} className="flex-none" />
        </button>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      <AccountMenu open={menuOpen} onClose={closeMenu} />
    </div>
  );
}
