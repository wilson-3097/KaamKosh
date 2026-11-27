import {
  Check,
  CirclePlus,
  Clock,
  IndianRupee,
  Package,
  TriangleAlert,
  User,
  Wrench,
} from "lucide-react";
import { useT } from "@/i18n/index.jsx";
import { cn } from "./cn.js";
import { PaidCheck } from "./icons.jsx";

const TONES = {
  ok: "bg-ok-tint text-ok",
  wait: "bg-wait-tint text-wait",
  late: "bg-late-tint text-late",
  plain: "bg-sunken text-ink",
};

const KINDS = {
  paid: { tone: "ok", icon: PaidCheck },
  pending: { tone: "wait", icon: Clock },
  new: { tone: "plain", icon: CirclePlus },
  in_progress: { tone: "plain", icon: Wrench },
  waiting_parts: { tone: "wait", icon: Package },
  completed: { tone: "ok", icon: Check },
  late: { tone: "late", icon: TriangleAlert },
  estimate: { tone: "wait", icon: IndianRupee },
  confirmed: { tone: "ok", icon: PaidCheck },
  self: { tone: "plain", icon: User },
  employer: { tone: "ok", icon: PaidCheck },
};

/**
 * The bare mark: a 16px icon and a word on a tint, 30px high, radius 8.
 * `tone` ok | wait | late | plain. Without an icon it is the job-number mark ("Job 141").
 */
export function Mark({ tone = "plain", icon: Icon, className, children, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex h-[30px] flex-none items-center gap-1.5 whitespace-nowrap rounded-mark",
        "text-small font-semibold",
        Icon ? "pr-2.5 pl-2" : "tabular px-2.5",
        TONES[tone],
        className,
      )}
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" size={16} className="flex-none" /> : null}
      {children}
    </span>
  );
}

/** A status with its icon and its word, in the screen's language. `label` replaces the word. */
export function StatusMark({ kind, label, className }) {
  const t = useT();
  const spec = KINDS[kind];
  if (!spec) return null;
  return (
    <Mark tone={spec.tone} icon={spec.icon} className={className} data-kind={kind}>
      {label ?? t(`status.${kind}`)}
    </Mark>
  );
}
