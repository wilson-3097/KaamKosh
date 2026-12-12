import type { ReactNode } from "react";
import { useT } from "@/i18n/index.jsx";

/** Dashed card: icon chip, a bold line, a small line, and a phrase the user can say. */
export function EmptyHint({
  icon,
  title,
  hint,
  sayPhrase,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  sayPhrase?: string;
}) {
  const t = useT();
  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        alignItems: "center",
        background: "var(--card)",
        border: "1px dashed oklch(0.25 0.01 180 / 0.22)",
        borderRadius: "var(--r-card)",
        padding: "16px var(--pad-card)",
      }}
    >
      <span
        style={{
          width: 44,
          height: 44,
          borderRadius: "var(--r-card-inner)",
          display: "grid",
          placeItems: "center",
          flex: "none",
          background: "var(--paper)",
          color: "var(--muted)",
        }}
      >
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <b style={{ display: "block", fontSize: 14 }}>{title}</b>
        <small style={{ display: "block", marginTop: 2, fontSize: 13, color: "var(--muted)" }}>
          {hint}
          {hint && sayPhrase ? " " : null}
          {sayPhrase ? (
            <>
              {t("rd.say", undefined)}{" "}
              <q style={{ fontStyle: "normal", fontWeight: 700, color: "var(--primary-text)" }}>
                {sayPhrase}
              </q>
            </>
          ) : null}
        </small>
      </div>
    </div>
  );
}
