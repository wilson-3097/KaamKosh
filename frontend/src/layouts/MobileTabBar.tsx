import { Link, useLocation } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import MicButton from "@/features/voice/mobile/MicButton.tsx";
import { useT } from "@/i18n/index.jsx";
import { sectionAt, useSections } from "@/session/sections.js";

/** The phone's one bottom bar: tabs left and right, the raised mic in the centre (docs/design/mobile-all). */
export default function MobileTabBar() {
  const t = useT();
  const here = sectionAt(useLocation().pathname);
  const all = useSections();
  // Owners: Home, Jobs | Community, Insights (Ask opens from Insights; My work and Team sit behind the avatar). A technician keeps the tabs the role has.
  const owner = all.some((s) => s.key === "home");
  const shown = all.filter((s) => s.nav && (!owner || !["mywork", "team", "ask"].includes(s.key)));
  // Community sits left of Insights on the phone; the web nav has it right of Insights.
  const tabs = [...shown.filter((s) => s.key !== "hisaab" && s.key !== "community")];
  const community = shown.find((s) => s.key === "community");
  const insights = shown.find((s) => s.key === "hisaab");
  if (community) tabs.push(community);
  if (insights) tabs.push(insights);
  const left = Math.ceil(tabs.length / 2);
  const tab = (item: (typeof tabs)[number]) => {
    const on = item.key === here;
    return (
      <Link
        key={item.key}
        to={item.to}
        className="kk-tab"
        aria-current={on ? "page" : undefined}
        data-on={on || undefined}
      >
        <Icon name={item.icon} size={24} strokeWidth={on ? 2.25 : 1.75} style={undefined} />
        <span>{t(item.label, undefined)}</span>
      </Link>
    );
  };
  return (
    <nav
      aria-label={t("shell.main", undefined)}
      className="kk-tabbar"
      style={{
        gridTemplateColumns: `repeat(${left}, 1fr) 88px repeat(${tabs.length - left}, 1fr)`,
      }}
    >
      {tabs.slice(0, left).map(tab)}
      <MicButton />
      {tabs.slice(left).map(tab)}
    </nav>
  );
}
