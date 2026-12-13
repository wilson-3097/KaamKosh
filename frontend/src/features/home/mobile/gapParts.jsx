// The parts of the manager's phone Home that the gap design changed (en-gap-home): the greeting
// with the server's morning line, the three-cell day strip, the Waiting-for-OK card with
// "Confirm all", and the Pending-money card with a Remind button per row.
import { Icon } from "@/components/ts/Icon.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { MIconButton } from "@/components/ts/m/MIconButton.jsx";
import { IconButton } from "@/components/ts/r3/index.ts";
import { useT } from "@/i18n/index.jsx";
import { Count } from "../Count.tsx";

const TITLE_BLOCK = { display: "flex", flexDirection: "column", gap: "4px" };
const H1 = {
  margin: "0",
  fontFamily: "var(--font-display)",
  fontSize: "var(--t26)",
  fontWeight: "800",
  letterSpacing: "-0.03em",
};
const BRIEF = { fontSize: "16px", lineHeight: "1.45", color: "var(--muted)" };

/** The greeting and, under it, the server's morning line (drawn only when there is one). */
export function Greeting({ greeting, line }) {
  return (
    <div style={TITLE_BLOCK}>
      <h1 style={H1}>{greeting}</h1>
      {line ? <span style={BRIEF}>{line}</span> : null}
    </div>
  );
}

const STRIP = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  background: "var(--card)",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-m)",
  boxShadow: "var(--sh-2)",
};
const CELL = { display: "flex", flexDirection: "column", gap: "2px", padding: "12px 14px" };
const CELL_LABEL = { fontSize: "var(--t13)", color: "var(--muted)" };
const CELL_VALUE = {
  fontFamily: "var(--font-display)",
  fontSize: "var(--t26)",
  fontWeight: "700",
  letterSpacing: "-0.03em",
  fontVariantNumeric: "tabular-nums",
};

/** DayStrip({ cells }): `cells` are `{ key, label, value, format }`; a missing value draws a dash. */
export function DayStrip({ cells }) {
  return (
    <div data-part="today" style={STRIP}>
      {cells.map((cell, i) => (
        <div
          key={cell.key}
          data-cell={cell.key}
          style={{
            ...CELL,
            borderLeft: i % 2 ? "1px solid var(--rule)" : "0",
            borderTop: i > 1 ? "1px solid var(--rule)" : "0",
          }}
        >
          <span style={CELL_LABEL}>{cell.label}</span>
          <span style={CELL_VALUE}>
            {cell.value === null ? (
              "–"
            ) : (
              <Count value={cell.value} id={`home:${cell.key}`} format={cell.format} />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

const CARD = {
  background: "var(--card)",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-m)",
  padding: "14px",
  display: "flex",
  flexDirection: "column",
};
const CARD_TITLE = { fontSize: "17px", fontWeight: "600" };
const JOB = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "12px 14px",
  border: "1px solid var(--rule)",
  borderRadius: "var(--r-s)",
};
const JOB_TOP = { display: "flex", alignItems: "center", gap: "8px" };
const JOB_NUMBER = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const JOB_TITLE = { flex: "1", fontSize: "17px", fontWeight: "600" };
const JOB_SUB = { fontSize: "15px", color: "var(--ink-muted)" };
const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };

const CHIP_TONE = { paid: "success", partial: "warning", pending: "warning" };

/** The payment chip of a waiting job: Paid, Part paid or Pending, as the server marks it. */
function PaymentChip({ tone, label }) {
  const t = `var(--${tone}`;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        height: "32px",
        padding: "0 10px",
        boxSizing: "border-box",
        borderRadius: "6px",
        border: `1px solid ${t}-line)`,
        background: `${t}-soft)`,
        color: `${t}-text)`,
        fontSize: "16px",
        fontWeight: "500",
        whiteSpace: "nowrap",
      }}
    >
      <Icon name="wallet" size={16} stroke={`${t}-text)`} strokeWidth={2} />
      {label}
    </span>
  );
}

const CONFIRM_ALL = {
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "40px",
  padding: "0 12px",
  borderRadius: "12px",
  border: "1px solid var(--neem, #12a373)",
  background: "var(--neem, #12a373)",
  color: "var(--neem-ink, #fff)",
  font: "inherit",
  fontSize: "var(--t13)",
  fontWeight: "600",
  whiteSpace: "nowrap",
};

/**
 * WaitingCard({ rows, busy, failed, onConfirmAll }): the finished jobs that wait for the manager's
 * OK. `rows` are `{ id, number, title, sub, payment: { key, label } | null }`.
 */
export function WaitingCard({ rows, count, busy, failed, onConfirmAll, onConfirm }) {
  const t = useT();
  return (
    <div data-part="awaiting" style={{ ...CARD, gap: "10px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={CARD_TITLE}>{t("gap.home.awaiting.phone", { n: count })}</span>
        <button
          type="button"
          aria-busy={busy}
          disabled={busy}
          onClick={onConfirmAll}
          style={CONFIRM_ALL}
        >
          <span aria-hidden="true" style={{ position: "absolute", inset: -4 }} />
          <Icon name="check-check" size={16} strokeWidth={1.8} style={{}} />
          {t("r3.team.confirmAll", { n: count })}
        </button>
      </div>
      {rows.map((row) => (
        <div key={row.id} data-job={row.id} style={JOB}>
          <div style={JOB_TOP}>
            <span style={JOB_NUMBER}>{row.number}</span>
            <span style={JOB_TITLE}>{row.title}</span>
            <IconButton
              pri
              sm
              icon="check"
              aria-label={t("gap.home.confirm")}
              disabled={busy}
              onClick={() => onConfirm(row.id)}
            />
          </div>
          <span style={JOB_SUB}>{row.sub}</span>
          {row.payment ? (
            <div style={CHIPS}>
              <PaymentChip
                tone={CHIP_TONE[row.payment.key] ?? "warning"}
                label={row.payment.label}
              />
            </div>
          ) : null}
        </div>
      ))}
      {failed ? (
        <MErrorLine>{t(failed === "network" ? "err.network" : "err.tryAgain")}</MErrorLine>
      ) : null}
    </div>
  );
}

const OWED_BIG = { fontSize: "28px", fontWeight: "600" };
const OWED_BIG_SUFFIX = { fontSize: "15px", fontWeight: "400", color: "var(--ink-muted)" };
const OWED_ROW = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "10px 0",
  borderTop: "1px solid var(--line)",
};
const OWED_TOP = { display: "flex", alignItems: "baseline", gap: "10px" };
const OWED_NAME = { flex: "1", fontSize: "16px", fontWeight: "500" };
const OWED_AMOUNT = {
  fontSize: "18px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
};
const OWED_BOTTOM = { display: "flex", alignItems: "center", gap: "10px" };
const OWED_SUB = { flex: "1", fontSize: "14px", color: "var(--ink-muted)" };
// Remind is an icon at the row's end.
const REMIND = {
  width: "44px",
  height: "44px",
  margin: "-4px -4px -4px 0",
  boxSizing: "border-box",
  border: "1px solid var(--line)",
  borderRadius: "999px",
};

/**
 * OwedCard({ total, jobs, rows, onRemind }): the money still due, most owed first. `total` is the
 * server's figure and `jobs` its count in words; `rows` are `{ id, number, title, amount, sub }`.
 */
export function OwedCard({ total, jobs, rows, onRemind }) {
  const t = useT();
  return (
    <div data-part="owed" style={{ ...CARD, gap: "8px" }}>
      <span style={CARD_TITLE}>{t("gap.home.owed.title")}</span>
      <span style={OWED_BIG}>
        {total}
        <span style={OWED_BIG_SUFFIX}>{` · ${jobs}`}</span>
      </span>
      <div>
        {rows.map((row) => (
          <div key={row.id} data-owed={row.id} style={OWED_ROW}>
            <div style={OWED_TOP}>
              <span style={OWED_NAME}>
                <span style={{ color: "var(--ink-muted)" }}>{row.number}</span>
                {` ${row.title}`}
              </span>
              <span style={OWED_AMOUNT}>{row.amount}</span>
            </div>
            <div style={OWED_BOTTOM}>
              <span style={OWED_SUB}>{row.sub}</span>
              <MIconButton
                icon="clock"
                label={t("gap.home.remind")}
                title={t("gap.home.remind")}
                style={REMIND}
                onClick={() => onRemind(row.id)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
