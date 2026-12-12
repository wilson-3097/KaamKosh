// The job page on the phone as one compact list of rows (owner, 30 Nov: an Urban Company booking
// card): each row is an icon and one line; a tap opens it in place, never in a sheet. A closed row
// keeps its content mounted (only hidden), so a half-typed field edit survives a close.
import { useId, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Chip } from "@/components/ts/m/redesign/index.ts";
import { PayIcon, payOf } from "@/features/jobs/mobile/soloParts.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { billTable } from "@/lib/breakdown.js";
import { money } from "@/lib/format.js";
import { BillCard, FieldCard } from "./JobFormParts.jsx";

// The mockup's white card: alpha border, the card radius.
const LIST = {
  border: "1px solid var(--line-a)",
  borderRadius: "var(--r-card)",
  padding: "0 var(--pad-card)",
  background: "var(--card)",
  overflow: "hidden",
};
// Every row draws its top rule; the list pulls the first one under its own border.
const INNER = { marginTop: "-1px" };
const ROW = { borderTop: "1px solid var(--line-a)" };
// The row's first line is always 56px high: the icon chip, the amount and the chevron sit in boxes of that height and the
// text has 17px above it and 18px below (21px line), so a row that opens onto several lines keeps them on its first line.
const HEAD = {
  display: "flex",
  alignItems: "flex-start",
  gap: "12px",
  width: "100%",
  minHeight: "56px",
  boxSizing: "border-box",
  textAlign: "left",
  font: "inherit",
  color: "var(--ink)",
  cursor: "pointer",
};
const GLYPH = { display: "inline-flex", alignItems: "center", flex: "none", height: "56px" };
const LINE = {
  flex: "1",
  minWidth: "0",
  padding: "17px 0 18px",
  fontSize: "15px",
  lineHeight: "21px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};
const LINE_OPEN = { ...LINE, whiteSpace: "normal", overflow: "visible" };
// A column of labels: "As said", "Finding", "Work" and "Bill" start their text on one edge.
const LABEL = {
  display: "inline-block",
  minWidth: "60px",
  marginRight: "8px",
  color: "var(--ink)",
  fontWeight: "700",
};
const SIDE = {
  ...GLYPH,
  gap: "6px",
  fontSize: "15px",
  fontWeight: "600",
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums",
};
const BODY = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "0 0 12px 48px",
  fontSize: "15px",
  lineHeight: "21px",
};
const TURNED = { transform: "rotate(180deg)" };

/** JobRows({ children }): the bordered box around the JobRow rows. */
export function JobRows({ children }) {
  return (
    <div style={LIST} data-part="job-rows">
      <div style={INNER}>{children}</div>
    </div>
  );
}

/**
 * JobRow({ name, icon, label, text, side, defaultOpen, children }): one row, "Label  text" on one
 * line (cut with …) and `side` (an amount, a count) at the end. A tap opens it: the content below,
 * or, for a row without content, the whole text.
 */
export function JobRow({ name, icon, label, text, side, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const hasBody = children !== undefined && children !== null && children !== false;
  return (
    <div style={ROW} data-section={name}>
      <button
        type="button"
        className="kk-btn-reset"
        aria-expanded={open}
        aria-controls={hasBody ? id : undefined}
        onClick={() => setOpen((was) => !was)}
        style={HEAD}
      >
        <span style={GLYPH}>
          <Chip tone="primary">
            <Icon name={icon} size={18} strokeWidth={2} />
          </Chip>
        </span>
        <span style={open ? LINE_OPEN : LINE}>
          {label ? <span style={LABEL}>{label}</span> : null}
          {text && !(open && hasBody) ? text : null}
        </span>
        {side ? <span style={SIDE}>{side}</span> : null}
        <span style={GLYPH}>
          <Icon
            name="chevron-down"
            size={18}
            stroke="var(--ink-muted)"
            strokeWidth={2}
            style={open ? TURNED : undefined}
          />
        </span>
      </button>
      {hasBody ? (
        // an inline display would beat `hidden`, so the closed body has no style
        <div id={id} hidden={!open} style={open ? BODY : undefined}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

const HEAD_BLOCK = { display: "flex", flexDirection: "column", gap: "6px" };
const HEAD_TOP = { display: "flex", alignItems: "flex-start", gap: "2px" };
const TITLE = {
  flex: "1",
  minWidth: "0",
  margin: "0",
  fontSize: "20px",
  lineHeight: "1.3",
  fontWeight: "600",
  color: "var(--ink)",
};
const ACTIONS = { display: "flex", alignItems: "center", gap: "2px", margin: "-6px -8px 0 0" };
const META = { fontSize: "14px", color: "var(--ink-muted)" };
const CHIPS = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" };
/** The small chip look of an MBadge in the job head. */
export const CHIP = { height: "26px", padding: "0 8px", gap: "4px", fontSize: "13px" };

/** JobHead({ title, meta, chips, actions }): the <h1>, the icon actions on its right, a grey line, the chips. */
export function JobHead({ title, meta, chips, actions }) {
  return (
    <div style={HEAD_BLOCK}>
      <div style={HEAD_TOP}>
        <h1 style={TITLE}>{title}</h1>
        {actions ? <div style={ACTIONS}>{actions}</div> : null}
      </div>
      {meta ? <span style={META}>{meta}</span> : null}
      {chips ? <div style={CHIPS}>{chips}</div> : null}
    </div>
  );
}

const QUIET_SIDE = { color: "var(--ink-muted)", fontWeight: "500" };
const PENCILS = { borderTop: "1px solid var(--line)", paddingTop: "4px" };

/**
 * The rows only a manager or a solo worker gets: Finding and Work (each opens to its pencil), and
 * the Bill (N items, the total and its payment icon), which opens to the payment summary and the
 * Amount, Payment and Parts cost pencils. `rows` is jobEditRows'.
 */
export function WorkAndBillRows({ detail, rows }) {
  const t = useT();
  const { lang } = useLang();
  const { job } = detail;
  const by = Object.fromEntries(rows.map((row) => [row.key, row]));
  const count = billTable(detail, pickLine(lang, job.work)).rows.length;
  return (
    <>
      {["finding", "work"].map((key) => (
        <JobRow
          key={key}
          name={key}
          icon={key === "finding" ? "search" : "wrench"}
          label={by[key].label}
          text={by[key].text}
        >
          {by[key].node}
        </JobRow>
      ))}
      <JobRow
        name="bill"
        icon="indian-rupee"
        label={t("gap.pm.bill")}
        text={count === 1 ? t("gap.pm.items.one") : t("gap.pm.items", { n: count })}
        side={
          <>
            {job.total > 0 ? money(job.total) : <span style={QUIET_SIDE}>—</span>}
            <PayIcon payment={payOf(job)} />
          </>
        }
      >
        <BillCard detail={detail} />
        <div style={PENCILS}>
          <FieldCard rows={[by.amount, by.payment, by.parts]} />
        </div>
      </JobRow>
    </>
  );
}

/** A count at the end of a row, in grey. */
export function RowCount({ n }) {
  return <span style={QUIET_SIDE}>{n}</span>;
}
