/** A status chip (word + colour). The word is clear alone, so it has no help bulb. */
export function StateChip({ label, tone }: { label: string; tone?: { bg: string; fg: string } }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 9px",
        borderRadius: "var(--r-pill, 999px)",
        fontSize: "var(--t13, 13px)",
        fontWeight: 700,
        whiteSpace: "nowrap",
        background: tone?.bg ?? "var(--paper-3, var(--surface-sunken, #e8e9e9))",
        color: tone?.fg ?? "var(--ink)",
      }}
    >
      {label}
    </span>
  );
}
