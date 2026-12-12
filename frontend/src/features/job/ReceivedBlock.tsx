import { CountdownRing } from "@/components/ts/CountdownRing.jsx";
import { failedWords } from "@/features/jobs/web/soloTable.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { useReceived } from "./useReceived.ts";

const BIG = {
  width: "100%",
  height: 52,
  borderRadius: "var(--r-m, 16px)",
  border: 0,
  background: "var(--neem, #007A55)",
  color: "var(--neem-ink, #fff)",
  fontSize: 16,
  fontWeight: 700,
  cursor: "pointer",
} as const;
const LINE = { fontSize: 14, fontWeight: 600, color: "var(--ok)" } as const;

/**
 * The one big "Mark received" button, then a 10 s undo ring, then "Received in full". The caller mounts it only for
 * someone who may take payment (never a technician).
 */
export function ReceivedBlock({
  jobId,
  due,
  total,
  canMark,
}: {
  jobId: number;
  due: number;
  total: number;
  /** Money is owed on this job (isOwed), so the server accepts the payment. */
  canMark: boolean;
}) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang } = useLang();
  const r = useReceived(jobId);
  const words = (() => {
    const f = r.failure as { refused?: { text: unknown }; code?: string } | null;
    if (!f) return "";
    return f.refused ? pickLine(lang, f.refused.text) : failedWords(f, t);
  })();
  let body = null;
  if (r.counting) {
    body = (
      <div role="status" style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ position: "relative", display: "inline-grid", placeItems: "center" }}>
          <CountdownRing
            size={56}
            stroke={5}
            fraction={r.fraction}
            label={t("r3.job.undo10")}
            track="var(--paper-3)"
          />
          <span style={{ position: "absolute", fontSize: 18, fontWeight: 500 }}>
            {r.secondsLeft}
          </span>
        </span>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <b style={{ fontSize: 15 }}>{t("r3.job.markedAmount", { amount: money(r.amount) })}</b>
          <span style={{ fontSize: 13, color: "var(--ink-muted)" }}>{t("r3.job.undo10")}</span>
        </span>
        <button
          type="button"
          onClick={r.undo}
          disabled={r.busy}
          style={{
            height: 36,
            padding: "0 14px",
            borderRadius: "var(--r-pill, 999px)",
            border: "1px solid var(--rule, var(--line))",
            background: "var(--card, #fff)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {t("action.undo")}
        </button>
      </div>
    );
  } else if (canMark && due > 0) {
    body = (
      <button type="button" style={BIG} disabled={r.busy} onClick={() => r.mark(due)}>
        {t("r3.job.markBtn", { amount: money(due) })}
      </button>
    );
  } else if (total > 0 && due <= 0) {
    body = <div style={LINE}>{t("r3.job.received")}</div>;
  }
  if (!body && !words) return null;
  return (
    <div data-part="received" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {body}
      {words ? (
        <span role="alert" style={{ fontSize: 14, color: "var(--danger-text)" }}>
          {words}
        </span>
      ) : null}
    </div>
  );
}
