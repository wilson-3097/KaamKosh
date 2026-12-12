// The white web card and its header row. One string with nine drawn padding / gap pairs; each pair
// is its own constant (do not normalise the numbers). Lifted from en-web-imran-jobs (20/10),
// en-web-imran-hisaab (20/14), en-web-raju-jobs (20/8), en-web-meena-home (20/6, and 20/14 with
// overflow: visible), en-web-raju-job141 (20/4, 16/14) and en-web-imran-ask (18/12 and 16/14,
// both with max-width: 760px).
const BASE_20 = {
  background: "var(--surface)",
  border: "1px solid var(--line-a)",
  borderRadius: "12px",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
  minWidth: "0",
};
const CARD_20_14 = BASE_20;
const CARD_20_10 = { ...BASE_20, gap: "10px" };
const CARD_20_8 = { ...BASE_20, gap: "8px" };
const CARD_20_6 = { ...BASE_20, gap: "6px" };
const CARD_20_4 = { ...BASE_20, gap: "4px" };
const CARD_16_14 = { ...BASE_20, padding: "16px" };
// en-web-meena-home "Cost requests": the reason menu hangs out of it.
const CARD_20_14_OVERFLOW = { ...BASE_20, overflow: "visible" };
// en-web-imran-ask answer card and not-available card.
const CARD_18_12_NARROW = { ...BASE_20, padding: "18px", gap: "12px", maxWidth: "760px" };
const CARD_16_14_NARROW = { ...BASE_20, padding: "16px", maxWidth: "760px" };

const BY = {
  "20/14": CARD_20_14,
  "20/10": CARD_20_10,
  "20/8": CARD_20_8,
  "20/6": CARD_20_6,
  "20/4": CARD_20_4,
  "16/14": CARD_16_14,
};
const NARROW = { "18/12": CARD_18_12_NARROW, "16/14": CARD_16_14_NARROW };

const HEAD = { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" };
const HEAD_TEXT = {
  flex: "1",
  minWidth: "160px",
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};
const HEAD_TITLE = { fontSize: "16px", fontWeight: "500" };
const HEAD_SUBTITLE = { fontSize: "14px", color: "var(--ink-muted)" };

/**
 * WCard({ pad = "20px", gap = "14px", narrow = false, overflowVisible = false, as = "div", style,
 *   children, ...rest })
 * Drawn pairs (pad/gap): 20/14, 20/10, 20/8, 20/6, 20/4, 16/14; narrow (max-width 760px): 18/12,
 * 16/14; overflowVisible: 20/14 only. Any other pair logs an error in DEV and draws 20/14.
 * `as` = "div" | "section" | "article" (an element for meaning; the look does not change).
 */
export function WCard({
  pad = "20px",
  gap = "14px",
  narrow = false,
  overflowVisible = false,
  as: Tag = "div",
  style,
  children,
  ...rest
}) {
  const key = `${Number.parseInt(pad, 10)}/${Number.parseInt(gap, 10)}`;
  let look = narrow ? NARROW[key] : BY[key];
  if (overflowVisible) look = key === "20/14" && !narrow ? CARD_20_14_OVERFLOW : undefined;
  if (!look) {
    if (import.meta.env.DEV) console.error(`WCard: ${key} is not a drawn card`);
    look = CARD_20_14;
  }
  return (
    <Tag {...rest} data-card={key} style={{ ...look, ...style }}>
      {children}
    </Tag>
  );
}

/**
 * WCardHead({ title, subtitle, action, titleId })
 * The header row of a card: a 16px title, an optional 14px muted subtitle under it, and an
 * optional trailing node (a ghost button, a badge). Wraps when narrow.
 */
export function WCardHead({ title, subtitle, action, titleId }) {
  return (
    <div style={HEAD}>
      <div style={HEAD_TEXT}>
        <span id={titleId} style={HEAD_TITLE}>
          {title}
        </span>
        {subtitle !== undefined && subtitle !== null ? (
          <span style={HEAD_SUBTITLE}>{subtitle}</span>
        ) : null}
      </div>
      {action ?? null}
    </div>
  );
}
