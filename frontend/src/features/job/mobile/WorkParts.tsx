// The mockup's list rows for "Work and parts" (sheet and full job): a tinted 36px chip, title and subtitle, the amount.
// Labour rows are green with a bolt, parts rows amber with a box; a missing kind is one muted "none" row.
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Chip } from "@/components/ts/m/redesign/index.ts";
import type { T } from "@/features/job/details/types.ts";
import { money } from "@/lib/format.js";

export interface WorkLine {
  key: string;
  title: string;
  sub?: string;
  amount: number;
  /** A part row that can be opened (edit) and removed. */
  onOpen?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}

const ROW: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "36px 1fr auto",
  gap: 12,
  alignItems: "center",
  padding: "10px var(--pad-card)",
  borderBottom: "1px solid var(--line-a)",
  minHeight: 56,
  boxSizing: "border-box",
  width: "100%",
  textAlign: "left",
  font: "inherit",
  color: "inherit",
  background: "transparent",
};

function Row({ line, tone, icon }: { line: WorkLine; tone: "primary" | "warning"; icon: string }) {
  const body = (
    <>
      <Chip tone={tone}>
        <Icon name={icon} size={18} strokeWidth={2} style={undefined} />
      </Chip>
      <span style={{ minWidth: 0 }}>
        <b style={{ display: "block", fontSize: 15 }}>{line.title}</b>
        {line.sub ? (
          <small style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>
            {line.sub}
          </small>
        ) : null}
      </span>
      <b style={{ fontSize: 15, fontVariantNumeric: "tabular-nums" }}>{money(line.amount)}</b>
    </>
  );
  const row = line.onOpen ? (
    <button
      type="button"
      onClick={line.onOpen}
      style={{ ...ROW, border: 0, borderBottom: "1px solid var(--line-a)", cursor: "pointer" }}
    >
      {body}
    </button>
  ) : (
    <div style={ROW}>{body}</div>
  );
  if (!line.onRemove) return row;
  return (
    <div data-part="part-row" style={{ display: "flex", alignItems: "center" }}>
      <div style={{ flex: 1, minWidth: 0 }}>{row}</div>
      <button
        type="button"
        aria-label={line.removeLabel}
        onClick={line.onRemove}
        style={{
          width: 48,
          height: 48,
          border: 0,
          background: "transparent",
          color: "var(--muted)",
          cursor: "pointer",
        }}
      >
        <Icon name="x" size={18} strokeWidth={2} style={undefined} />
      </button>
    </div>
  );
}

function None({ icon, text, say }: { icon: string; text: string; say?: ReactNode }) {
  return (
    <div
      data-part="none-row"
      style={{
        ...ROW,
        color: "var(--muted)",
        fontSize: 13,
        background: "oklch(0.25 0.01 180 / 0.03)",
      }}
    >
      <Chip tone="muted">
        <Icon name={icon} size={18} strokeWidth={2} style={undefined} />
      </Chip>
      <span>
        {text}
        {say}
      </span>
      <span />
    </div>
  );
}

const phrase = (t: T, text: string) => (
  <>
    {". "}
    {t("rd.say")} <b style={{ color: "var(--neem-text, var(--neem))" }}>{text}</b>
  </>
);

/** The white card: labour rows, then parts rows, then a "none" row for each kind that is empty. `hints` adds the phrase to say. */
export function WorkRows({
  t,
  labour,
  parts,
  hints = false,
}: {
  t: T;
  labour: WorkLine[];
  parts: WorkLine[];
  hints?: boolean;
}) {
  return (
    <div
      data-part="work-rows"
      style={{
        background: "var(--card)",
        border: "1px solid var(--line-a)",
        borderRadius: "var(--r-card)",
        overflow: "hidden",
      }}
    >
      <div style={{ marginBottom: -1 }}>
        {labour.length ? (
          labour.map((l) => <Row key={l.key} line={l} tone="primary" icon="zap" />)
        ) : (
          <None
            icon="zap"
            text={t("rd.m.noLabour")}
            say={hints ? phrase(t, t("rd.m.sayLabour")) : undefined}
          />
        )}
        {parts.length ? (
          parts.map((l) => <Row key={l.key} line={l} tone="warning" icon="package" />)
        ) : (
          <None
            icon="package"
            text={t("rd.job.partsEmpty")}
            say={hints ? phrase(t, t("rd.job.sayParts")) : undefined}
          />
        )}
      </div>
    </div>
  );
}
