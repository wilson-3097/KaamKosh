import { useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/kk";
import AccountSheet from "@/features/account/AccountSheet.jsx";
import { usePick, useT } from "@/i18n/index.jsx";
import { cn } from "@/lib/utils.js";
import { useSession } from "@/session/index.jsx";
import { useSections } from "@/session/sections.js";

const TAB = "flex h-[48px] min-w-[48px] flex-none items-stretch whitespace-nowrap text-heading";

/** The phone frame: section tabs and the avatar on top, a scrolling body, the footer pinned below. */
export default function PhoneShell({ section, footer, children }) {
  const { me } = useSession();
  const sections = useSections();
  const pick = usePick();
  const t = useT();
  const [accountOpen, setAccountOpen] = useState(false);
  const name = pick.field(me?.user, "name");
  const only = sections.length === 1 ? sections[0] : null;

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-paper pt-safe text-body text-ink">
      <header className="flex flex-none items-center gap-[12px] px-[20px] pt-[16px]">
        <div className="min-w-0 flex-1">
          {only ? (
            <h1 className="flex h-[48px] items-center whitespace-nowrap text-heading font-semibold">
              {t(only.label)}
            </h1>
          ) : (
            // Three sections ("Jobs", "Summary", "My work") fit a 360 px phone with 16 px between
            // them; on anything narrower the row scrolls sideways instead of running under the avatar.
            <nav
              aria-label={t("shell.sections")}
              className={cn(
                "flex items-center overflow-x-auto [scrollbar-width:none]",
                sections.length > 2 ? "gap-[16px]" : "gap-[20px]",
              )}
            >
              {sections.map((item) =>
                item.key === section ? (
                  <Link
                    key={item.key}
                    to={item.to}
                    aria-current="page"
                    className={`${TAB} font-semibold text-ink`}
                  >
                    <span className="relative inline-flex items-center">
                      {t(item.label)}
                      <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-[2px] left-0 h-[3px] rounded-[2px] bg-ink"
                      />
                    </span>
                  </Link>
                ) : (
                  <Link key={item.key} to={item.to} className={`${TAB} font-normal text-ink-2`}>
                    <span className="relative inline-flex items-center">{t(item.label)}</span>
                  </Link>
                ),
              )}
            </nav>
          )}
        </div>
        <button
          type="button"
          aria-label={name}
          aria-haspopup="dialog"
          onClick={() => setAccountOpen(true)}
          className="flex flex-none rounded-[24px]"
        >
          <Avatar name={name} size={48} tone="ink" />
        </button>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      {footer ? <div className="flex-none">{footer}</div> : null}
      <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
