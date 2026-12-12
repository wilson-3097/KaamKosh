import { StateChip } from "@/components/ts/r3/index.ts";
import { useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { prefersReducedMotion } from "@/lib/motion.ts";
import { payChip } from "./payChip.ts";

const NUM = { fontVariantNumeric: "tabular-nums" } as const;

/** The money state of a job: the chip (the card's one help bulb), received of total, and the progress bar. */
// biome-ignore lint/suspicious/noExplicitAny: the job is a plain API object, read by field
export function PayFigure({ job, size = 40 }: { job: any; size?: number }) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const total = Number(job.total) || 0;
  if (total <= 0) return null;
  const paid = Number(job.paid) || 0;
  const chip = payChip(job, t);
  return (
    <>
      <div
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}
      >
        <StateChip label={chip.label} tone={chip.tone} />
        <span style={{ ...NUM, fontSize: 13, color: "var(--ink-muted)" }}>
          {`${t("r3.job.of")} ${money(total)}`}
        </span>
      </div>
      <div style={{ ...NUM, fontSize: size, fontWeight: 700, lineHeight: 1 }}>{money(paid)}</div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={paid}
        aria-label={t("r3.job.receivedSoFar")}
        style={{ height: 10, borderRadius: 9, background: "var(--paper-2)", overflow: "hidden" }}
      >
        <i
          style={{
            display: "block",
            height: "100%",
            width: `${Math.min(100, (paid / total) * 100)}%`,
            background: "var(--ok)",
            borderRadius: 9,
            transition: prefersReducedMotion() ? "none" : "width 0.9s var(--ease, ease)",
          }}
        />
      </div>
    </>
  );
}
