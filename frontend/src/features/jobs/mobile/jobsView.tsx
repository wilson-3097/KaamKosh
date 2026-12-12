// Pieces of the redesigned phone Jobs list: the Cards / List choice (remembered), the owed line with its read-out.
import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { SegSwitch, SpeakButton } from "@/components/ts/m/redesign/index.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";

export type JobsView = "cards" | "list";
const KEY = "kk.jobsView";

/** The chosen layout, kept in localStorage (a blocked store just means Cards each visit). */
export function useJobsView(): [JobsView, (v: JobsView) => void] {
  const [view, setView] = useState<JobsView>(() => {
    try {
      return localStorage.getItem(KEY) === "list" ? "list" : "cards";
    } catch {
      return "cards";
    }
  });
  const choose = (next: JobsView) => {
    setView(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // not saved: the choice still holds for this visit
    }
  };
  return [view, choose];
}

export function JobsViewSwitch({
  view,
  onChange,
}: {
  view: JobsView;
  onChange: (v: JobsView) => void;
}) {
  const t = useT() as (key: string) => string;
  return (
    <SegSwitch
      value={view}
      label={t("rd.jobs.view")}
      onChange={(id) => onChange(id === "list" ? "list" : "cards")}
      options={[
        { id: "cards", label: t("rd.jobs.cards"), icon: "square" },
        { id: "list", label: t("rd.jobs.list"), icon: "list" },
      ]}
    />
  );
}

/** Wallet icon, the figure to collect, and a button that reads "N jobs, ₹X to collect". */
export function OwedLine({ total, count }: { total: number; count: number }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const amount = money(total);
  return (
    <div
      data-part="owed"
      style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--warning-text)" }}
    >
      <Icon name="wallet" size={20} strokeWidth={2} style={undefined} />
      <b style={{ flex: 1, fontSize: 17, fontVariantNumeric: "tabular-nums" }}>{amount}</b>
      <SpeakButton text={t("rd.jobs.summary", { n: count, amount })} label={t("rd.jobs.speak")} />
    </div>
  );
}
