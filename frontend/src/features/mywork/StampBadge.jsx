import { Tip } from "@/components/ts/HelpTip.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";
import { WBadge } from "@/components/ts/w/WBadge.jsx";
import { useT } from "@/i18n/index.jsx";

const STAMP = {
  self: { tone: "info", icon: "user-check", key: "stamp.self", tip: "help.stamp.self" },
  employer: {
    tone: "success",
    icon: "shield-check",
    key: "stamp.employer",
    tip: "help.stamp.employer",
  },
};

/** The stamp of a work row as an icon badge with a tip; the word stays for screen readers. */
export function StampBadge({ stamp, web = false }) {
  const t = useT();
  const look = STAMP[stamp] ?? STAMP.self;
  const Badge = web ? WBadge : MBadge;
  return (
    <Tip text={t(look.tip)}>
      <Badge tone={look.tone} icon={look.icon}>
        <VisuallyHidden>{t(look.key)}</VisuallyHidden>
      </Badge>
    </Tip>
  );
}
