import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { Ico, type IcoName } from "./Ico.tsx";
import type { JobMoney, StampKind } from "./jobMoney.ts";
import type { T } from "./types.ts";

const ICON: Record<StampKind, IcoName> = {
  paid: "check",
  part: "half",
  pending: "clock",
  loss: "down",
};

/** The words of the stamp: Paid, Part paid · left ₹X, Pending · ₹X due, Loss · ₹X. */
export function stampText(kind: StampKind, m: JobMoney, t: T): string {
  if (kind === "paid") return t("jd.stamp.paid");
  if (kind === "part") return t("jd.stamp.part", { amount: money(m.left) });
  if (kind === "pending") return t("jd.stamp.pending", { amount: money(m.left) });
  return t("jd.stamp.loss", { amount: money(Math.abs(m.profit ?? 0)) });
}

/** The rubber stamp beside the title. It stamps down once (CSS; reduced motion shows it still). Nothing before a bill. */
export function Stamp({ m }: { m: JobMoney }) {
  const t = useT() as T;
  if (!m.stamp) return null;
  return (
    <span className={`jd-stk ${m.stamp}`} data-stamp={m.stamp}>
      <Ico name={ICON[m.stamp]} />
      {stampText(m.stamp, m, t)}
    </span>
  );
}
