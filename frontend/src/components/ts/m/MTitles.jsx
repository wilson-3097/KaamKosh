// The headings of the phone-width design. The near-duplicates stay apart on purpose:
// 24px pushed pages, 22px root pages, the 22px list title with no line-height, the sheet title.

// en-imran-job (h1 of every pushed page and of the start pages).
const PAGE_24 = {
  margin: "0",
  fontSize: "24px",
  lineHeight: "1.3",
  fontWeight: "800",
  fontFamily: "var(--font-display)",
  letterSpacing: "-0.02em",
  color: "var(--ink)",
};
// en-imran-jobs "Jobs", en-meena-home "Home" (h1 of a root page).
const PAGE_22 = {
  margin: "0",
  fontSize: "22px",
  lineHeight: "1.3",
  fontWeight: "600",
  color: "var(--ink)",
};
// en-raju-jobs "Open jobs · 7": no line-height and no colour, unlike PAGE_22.
const LIST_22 = { margin: "0", fontSize: "22px", fontWeight: "600" };
const LIST_COUNT = { color: "var(--ink-muted)", fontWeight: "500" };
// en-meena-job137 "Why not?" (h2 of a bottom sheet).
const SHEET_22 = { margin: "0", fontSize: "22px", fontWeight: "600" };
// en-mic-permission: the same h2, centred.
const SHEET_22_CENTER = { margin: "0", fontSize: "22px", fontWeight: "600", textAlign: "center" };
// en-imran-job "Earlier here · 2".
const SECTION_17_TOP_4 = { fontSize: "17px", fontWeight: "600", marginTop: "4px" };
// en-raju-job141 "Updates".
const SECTION_17_TOP_6 = { fontSize: "17px", fontWeight: "600", marginTop: "6px" };
// en-imran-hisaab card headers.
const CARD_HEAD = { display: "flex", flexDirection: "column", gap: "2px" };
const CARD_TITLE_17 = { fontSize: "17px", fontWeight: "600" };
const CARD_SUBTITLE_16 = { fontSize: "16px", color: "var(--ink-muted)" };

/** PageTitle24({ id, children }): the <h1> of a pushed page and of every start page. */
export function PageTitle24({ children, ...rest }) {
  return (
    <h1 {...rest} style={PAGE_24}>
      {children}
    </h1>
  );
}

/** PageTitle22({ id, children }): the <h1> of a root page (solo Jobs, manager Home). */
export function PageTitle22({ children, ...rest }) {
  return (
    <h1 {...rest} style={PAGE_22}>
      {children}
    </h1>
  );
}

/**
 * ListTitle22({ count, id, children }): the <h1> of the shop's job list, "Open jobs · 7".
 * `count` is a number; with null or undefined the grey part is left out.
 */
export function ListTitle22({ count, children, ...rest }) {
  if (count === null || count === undefined) {
    return (
      <h1 {...rest} style={LIST_22}>
        {children}
      </h1>
    );
  }
  return (
    <h1 {...rest} style={LIST_22}>
      {children} <span style={LIST_COUNT}>{`· ${count}`}</span>
    </h1>
  );
}

/** SheetTitle22({ center, id, children }): the <h2> of a bottom sheet. `center` on the mic sheet. */
export function SheetTitle22({ center = false, children, ...rest }) {
  return (
    <h2 {...rest} style={center ? SHEET_22_CENTER : SHEET_22}>
      {children}
    </h2>
  );
}

/** SectionTitle17({ top: "4"|"6", children }): a section label in a page body. A <div>, as drawn. */
export function SectionTitle17({ top = "4", children, ...rest }) {
  return (
    <div {...rest} style={String(top) === "6" ? SECTION_17_TOP_6 : SECTION_17_TOP_4}>
      {children}
    </div>
  );
}

/** CardTitle17({ children }): the title of a card. A <span>. */
export function CardTitle17({ children, ...rest }) {
  return (
    <span {...rest} style={CARD_TITLE_17}>
      {children}
    </span>
  );
}

/** CardSubtitle16({ children }): the grey line under a card title. A <span>. */
export function CardSubtitle16({ children, ...rest }) {
  return (
    <span {...rest} style={CARD_SUBTITLE_16}>
      {children}
    </span>
  );
}

/** CardHead({ title, subtitle }): the title block of a Hisaab or passport card. */
export function CardHead({ title, subtitle }) {
  return (
    <div style={CARD_HEAD}>
      <CardTitle17>{title}</CardTitle17>
      {subtitle ? <CardSubtitle16>{subtitle}</CardSubtitle16> : null}
    </div>
  );
}
