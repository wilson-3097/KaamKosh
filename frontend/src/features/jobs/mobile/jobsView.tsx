// Pieces of the redesigned phone Jobs list: the Cards / List choice (remembered), the owed line with its read-out.
import { type ReactNode, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { SpeakButton } from "@/components/ts/m/redesign/index.ts";
import { useT } from "@/i18n/index.jsx";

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

const OPTIONS: { id: JobsView; icon: string; key: string }[] = [
  { id: "cards", icon: "grid", key: "rd.jobs.cards" },
  { id: "list", icon: "list", key: "rd.jobs.list" },
];

/** The page title: 24px, weight 800 (the mockup's .trow h2). */
export function JobsTitle({ children }: { children: ReactNode }) {
  return (
    <h1
      style={{
        margin: 0,
        fontFamily: "var(--font-display)",
        fontSize: 24,
        fontWeight: 800,
        letterSpacing: "-0.02em",
      }}
    >
      {children}
    </h1>
  );
}

/** Compact two-icon Cards / List toggle: a 88x32 track, a sliding thumb, 48px tap areas, no text. */
export function JobsViewSwitch({
  view,
  onChange,
}: {
  view: JobsView;
  onChange: (v: JobsView) => void;
}) {
  const t = useT() as (key: string) => string;
  const at = view === "list" ? 1 : 0;
  return (
    <div
      role="radiogroup"
      aria-label={t("rd.jobs.view")}
      style={{
        position: "relative",
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        width: 88,
        height: 48,
        margin: "0 2px",
        flex: "none",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 8,
          height: 32,
          borderRadius: 16,
          background: "oklch(0.25 0.01 180 / 0.09)",
        }}
      />
      <span
        aria-hidden="true"
        data-testid="view-pill"
        style={{
          position: "absolute",
          top: 11,
          left: 6,
          width: 32,
          height: 26,
          borderRadius: 13,
          background: "var(--card)",
          boxShadow: "0 1px 3px oklch(0.2 0.02 180 / 0.18)",
          transform: `translateX(${at * 44}px)`,
          transition: "transform 0.12s var(--ease)",
        }}
      />
      {OPTIONS.map((o) => {
        const on = o.id === view;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a sliding-pill toggle, not a native radio
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={t(o.key)}
            onClick={() => onChange(o.id)}
            style={{
              position: "relative",
              height: 48,
              minWidth: 44,
              padding: 0,
              border: 0,
              background: "transparent",
              display: "grid",
              placeItems: "center",
              color: on ? "var(--ink)" : "var(--muted)",
              cursor: "pointer",
            }}
          >
            <Icon name={o.icon} size={16} strokeWidth={2} style={undefined} />
          </button>
        );
      })}
    </div>
  );
}

/** Top-right icon row of the phone Jobs lists: read-out (when there is a line), Cards / List, Export. */
export function JobsToolbar({
  view,
  onChange,
  showView = true,
  speakText,
  children,
}: {
  view: JobsView;
  onChange: (v: JobsView) => void;
  showView?: boolean;
  speakText?: string;
  children?: ReactNode;
}) {
  const t = useT() as (key: string) => string;
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 0,
      }}
    >
      {speakText ? <SpeakButton compact ink text={speakText} label={t("rd.jobs.speak")} /> : null}
      {showView ? <JobsViewSwitch view={view} onChange={onChange} /> : null}
      {children}
    </div>
  );
}
