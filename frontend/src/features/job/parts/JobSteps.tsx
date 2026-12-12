import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import type { JobStatus } from "../../../../../shared/types.ts";

const TONE = {
  done: { bg: "var(--ok-soft, #e3f4ea)", fg: "var(--ok, #0a7a48)" },
  now: { bg: "var(--warning-soft, #fff1dc)", fg: "var(--warning-text, #9a5b00)" },
  todo: { bg: "var(--paper-3, #e8e9e9)", fg: "var(--ink-muted)" },
} as const;

export interface JobStepsProps {
  /** Already formatted day of the job ("Mon 7 Dec"). */
  loggedOn: string;
  status: JobStatus;
  total: number;
  paid: number;
}

/** Four steps: logged, work, bill, paid. Done is green, the next one amber, the rest grey. */
export function JobSteps({ loggedOn, status, total, paid }: JobStepsProps) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const left = Math.max(0, total - paid);
  const reached = [true, status === "completed", total > 0, total > 0 && left === 0];
  const now = reached.indexOf(false);
  const steps = [
    [t("r3.job.step.logged"), loggedOn],
    [t("r3.job.step.finished"), t(`status.${status}`)],
    [t("r3.job.step.billed"), total > 0 ? money(total) : ""],
    [
      t("r3.job.step.paid"),
      !total ? "" : left > 0 ? t("r3.job.soFar", { amount: money(paid) }) : t("r3.job.inFull"),
    ],
  ];
  return (
    <ol
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: 8,
        margin: 0,
        padding: 0,
        listStyle: "none",
      }}
    >
      {steps.map(([label, sub], i) => {
        const state = reached[i] ? "done" : i === now ? "now" : "todo";
        const tone = TONE[state];
        return (
          <li
            key={label}
            data-state={state}
            aria-current={state === "now" ? "step" : undefined}
            style={{ minWidth: 0 }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-grid",
                placeItems: "center",
                width: 24,
                height: 24,
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 700,
                background: tone.bg,
                color: tone.fg,
              }}
            >
              {i + 1}
            </span>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{label}</div>
            <div style={{ fontSize: 13, color: "var(--ink-muted)" }}>{sub}</div>
          </li>
        );
      })}
    </ol>
  );
}
