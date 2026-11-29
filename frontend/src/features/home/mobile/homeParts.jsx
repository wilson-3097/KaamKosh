// The parts only the manager's phone Home draws: the today box, the four count tiles, the
// awaiting-OK rows and the cost request card (lifted from en-meena-home).
import { Link } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MCard } from "@/components/ts/m/MCard.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { useT } from "@/i18n/index.jsx";

const TODAY_BOX = {
  padding: "16px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};
const TODAY_DAY = { fontSize: "16px", color: "var(--ink-muted)" };
const TODAY_LINE = { fontSize: "18px", lineHeight: "1.45", fontWeight: "500" };

/** The grey box under the title: today's date and the server's sentence about the day. */
export function TodayBox({ day, line }) {
  return (
    <div data-part="today" style={TODAY_BOX}>
      <span style={TODAY_DAY}>{day}</span>
      <span style={TODAY_LINE}>{line}</span>
    </div>
  );
}

export const TILE_GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "10px",
};
const TILE = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "10px",
  padding: "16px",
  minHeight: "120px",
  boxSizing: "border-box",
  borderRadius: "12px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  textDecoration: "none",
  color: "var(--ink)",
  fontFamily: "inherit",
  textAlign: "left",
  cursor: "pointer",
};
const TILE_LABEL = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "16px",
  fontWeight: "500",
};
const TILE_ICON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "32px",
  height: "32px",
  borderRadius: "8px",
};
const TILE_COUNT = {
  fontSize: "40px",
  lineHeight: "44px",
  fontWeight: "600",
  letterSpacing: "-0.02em",
  fontVariantNumeric: "tabular-nums",
};

// The four tiles as drawn: the text, soft and line colours and the icon of each.
const TILES = {
  open: { tone: "info", icon: "list" },
  late: { tone: "danger", icon: "triangle-alert" },
  parts: { tone: "warning", icon: "package" },
  awaiting: { tone: "primary", icon: "shield-check" },
};

/** One count tile; it opens the list behind it at /home/<tile>. */
export function CountTile({ tile, label, count }) {
  const look = TILES[tile];
  const text = `var(--${look.tone}-text)`;
  return (
    <Link to={`/home/${tile}`} data-tile={tile} className="kk-hover-surface" style={TILE}>
      <span style={{ ...TILE_LABEL, color: text }}>
        <span
          style={{
            ...TILE_ICON,
            background: `var(--${look.tone}-soft)`,
            border: `1px solid var(--${look.tone}-line)`,
          }}
        >
          <Icon name={look.icon} size={18} stroke={text} strokeWidth={2} />
        </span>
        {label}
      </span>
      <span style={TILE_COUNT}>{count}</span>
    </Link>
  );
}

const CARD_HEAD = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
};
const CARD_TITLE = { fontSize: "17px", fontWeight: "600" };
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 0",
  borderTop: "1px solid var(--line)",
};
const ROW_TEXT = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const ROW_TITLE = { fontSize: "17px", fontWeight: "600" };
const MUTED = { color: "var(--ink-muted)" };
const ROW_SUB = { fontSize: "16px", color: "var(--ink-muted)" };
const OR_SAY = { fontSize: "16px", color: "var(--ink-muted)", textAlign: "center" };

/** A failed save is said in one red line; nothing was changed. */
function SaveFailed({ failed }) {
  const t = useT();
  if (!failed) return null;
  return <MErrorLine>{t(failed === "network" ? "err.network" : "err.tryAgain")}</MErrorLine>;
}

/**
 * The finished jobs that wait for the manager's OK: a row each with its own OK, then OK all.
 * `rows` are ready-made `{ id, number, title, sub }`; `busyId` is the row being saved (or "all").
 */
export function AwaitingCard({ rows, busy, busyId, failed, onOk, onOkAll }) {
  const t = useT();
  return (
    <MCard pad="16" gap="10" data-part="awaiting">
      <div style={CARD_HEAD}>
        <span style={CARD_TITLE}>{t("m.home.awaitingYourOk", { n: rows.length })}</span>
      </div>
      <div>
        {rows.map((row) => (
          <div key={row.id} data-job={row.id} style={ROW}>
            <div style={ROW_TEXT}>
              <span style={ROW_TITLE}>
                <span style={MUTED}>{row.number}</span>
                {row.title ? ` ${row.title}` : ""}
              </span>
              <span style={ROW_SUB}>{row.sub}</span>
            </div>
            <MButton
              variant="secondary"
              size="48"
              icon="check"
              busy={busyId === row.id}
              disabled={busy}
              onClick={() => onOk(row.id)}
            >
              {t("m.home.ok")}
            </MButton>
          </div>
        ))}
      </div>
      <MButton
        variant="primary"
        size="56"
        icon="check"
        busy={busyId === "all"}
        disabled={busy}
        onClick={onOkAll}
      >
        {t("m.home.okAll")}
      </MButton>
      <span style={OR_SAY}>{t("m.home.orSay")}</span>
      <SaveFailed failed={failed} />
    </MCard>
  );
}

const BADGE_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const QUOTE = { fontSize: "17px", lineHeight: "1.45" };
const BUTTONS = { display: "flex", gap: "10px" };

/**
 * A cost request that waits for an answer. `No` opens the job with the reason sheet (router
 * state), `OK` approves it here.
 */
export function CostRequestCard({ request, busy, disabled, failed, onApprove }) {
  const t = useT();
  return (
    <MCard pad="16" gap="10" data-part="cost-request" data-update={request.updateId}>
      <div style={BADGE_ROW}>
        <MBadge tone="warning" icon="indian-rupee">
          {t("m.home.costRequest")}
        </MBadge>
      </div>
      <span style={ROW_TITLE}>
        <span style={MUTED}>{request.number}</span>
        {request.title ? ` ${request.title}` : ""}
      </span>
      {request.said ? <span style={QUOTE}>{`“${request.said}”`}</span> : null}
      <span style={ROW_SUB}>{request.meta}</span>
      <div style={BUTTONS}>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="x"
          to={`/jobs/${request.jobId}`}
          state={{ decide: request.updateId, from: "home" }}
        >
          {t("action.no")}
        </MButton>
        <MButton
          variant="secondary"
          size="48"
          flex
          icon="check"
          busy={busy}
          disabled={disabled}
          onClick={onApprove}
        >
          {t("m.home.ok")}
        </MButton>
      </div>
      <SaveFailed failed={failed} />
    </MCard>
  );
}

/** A page that is still loading: still blocks in the shape of the content (no word is drawn for it). */
export function Loading() {
  const block = { height: "120px", borderRadius: "8px", background: "var(--surface-subtle)" };
  return (
    <div
      role="status"
      aria-busy="true"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      <div style={block} />
      <div style={block} />
      <div style={block} />
    </div>
  );
}

/** A read that failed: the red line and a Retry that asks again. */
export function LoadFailed({ onRetry, busy = false }) {
  const t = useT();
  return (
    <>
      <MErrorLine>{t("err.notLoaded")}</MErrorLine>
      <MButton variant="secondary" size="48" busy={busy} onClick={onRetry}>
        {t("action.retry")}
      </MButton>
    </>
  );
}
