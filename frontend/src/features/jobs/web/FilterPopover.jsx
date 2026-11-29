// The Filter button beside the search box and the popover it opens (en-gap-web-filter for the
// manager, en-gap-web-tech for the technician). A tap on a chip changes the page address at once
// (?status=&payment=&assignee=&period=&repeat=&confirmed=&sort=), so a link can be shared and Back
// walks through the filters; "Show N jobs" only closes the popover. The rows come from rowsFor.
import { useId, useRef, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { Popover } from "@/components/ts/Popover.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { clearFilters, countActive, rowsFor, withFilter } from "@/data/jobFilters.js";
import { useT } from "@/i18n/index.jsx";

const BUTTON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  height: "40px",
  padding: "0 14px",
  boxSizing: "border-box",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-xs)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
  cursor: "pointer",
};
const POPOVER = {
  position: "absolute",
  top: "48px",
  zIndex: "3",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  // a short window scrolls the panel; the foot below stays in view
  maxHeight: "calc(100vh - 260px)",
  overflowY: "auto",
};
const MANAGER_POPOVER = {
  ...POPOVER,
  left: "0",
  width: "420px",
  padding: "18px",
  gap: "14px",
  fontSize: "14px",
};
const TECH_POPOVER = { ...POPOVER, right: "0", width: "360px", padding: "16px", gap: "12px" };
const ROW = { display: "flex", flexDirection: "column", gap: "6px" };
const ROW_LABEL = { fontSize: "13px", fontWeight: "600", color: "var(--ink-muted)" };
const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };
const CHIP = {
  height: "32px",
  padding: "0 12px",
  borderRadius: "999px",
  fontFamily: "inherit",
  fontSize: "13px",
  cursor: "pointer",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  color: "var(--ink)",
};
const CHIP_ON = {
  ...CHIP,
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
};
const FOOT = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  position: "sticky",
  bottom: "-18px",
  margin: "0 -18px -18px",
  padding: "12px 18px",
  background: "var(--surface)",
  borderTop: "1px solid var(--line)",
};
const CLEAR = {
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--primary-text)",
  background: "transparent",
  border: "0",
  padding: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
const CHECK = { display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" };
const CHECKBOX = { width: "18px", height: "18px", accentColor: "var(--primary)" };
const NOTE = { fontSize: "12px", color: "var(--ink-muted)" };
const DATES = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
};
const DATE = {
  height: "32px",
  padding: "0 8px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontFamily: "inherit",
  fontSize: "13px",
  color: "var(--ink)",
  background: "var(--surface)",
};

const STATUSES = ["new", "in_progress", "waiting_parts", "completed"];
const PAYMENTS = [
  ["unpaid", "gap.jw.pay.unpaid"],
  ["partial", "pay.partial"],
  ["paid", "pay.paid"],
  ["due", "gap.jw.pay.due"],
];
const PERIODS = ["today", "yesterday", "week", "month"];
const SORTS = ["newest", "oldest", "amount_high", "amount_low", "due_high"];

function Chip({ on, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={on ? "true" : "false"}
      style={on ? CHIP_ON : CHIP}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Row({ label, children }) {
  return (
    <div style={ROW}>
      <span style={ROW_LABEL}>{label}</span>
      <div style={CHIPS}>{children}</div>
    </div>
  );
}

/**
 * FilterPopover({ filters, onChange, who, shown, assignees })
 * `filters`: the filter object on screen; `onChange(next)` writes it to the address. `who`: the
 * session's `me.user` (its role picks the rows). `shown`: the job count for "Show N jobs".
 * `assignees`: names for the "Given to" row (a manager).
 */
export default function FilterPopover({ filters, onChange, who, shown, assignees = [] }) {
  const t = useT();
  const anchor = useRef(null);
  const dialog = useId();
  const [open, setOpen] = useState(false);
  const [dates, setDates] = useState(false);
  const rows = rowsFor(who);
  const technician = who?.role === "technician";
  const active = countActive(filters);
  const set = (patch) => onChange(withFilter(filters, patch));
  const pick = (key, value) => set({ [key]: filters[key] === value ? null : value });
  const status = filters.status ?? [];
  const datesOn = dates || Boolean(filters.from);

  return (
    <div style={{ position: "relative" }}>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open ? "true" : "false"}
        aria-controls={open ? dialog : undefined}
        style={open ? { ...BUTTON, borderColor: "var(--primary)" } : BUTTON}
        onClick={() => setOpen((was) => !was)}
      >
        <Icon name="list" size={16} stroke="var(--ink)" strokeWidth={2} />
        {active > 0 ? t("gap.jw.filter.count", { n: active }) : t("gap.jw.filter")}
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        initialFocus="first"
        id={dialog}
        role="dialog"
        aria-label={t("gap.jw.filter")}
        style={technician ? TECH_POPOVER : MANAGER_POPOVER}
      >
        {rows.includes("status") ? (
          <Row label={t("gap.jw.row.status")}>
            {STATUSES.map((id) => (
              <Chip
                key={id}
                on={status.includes(id)}
                onClick={() => {
                  const next = status.includes(id)
                    ? status.filter((s) => s !== id)
                    : [...status, id];
                  set({ status: next.length > 0 ? next : null });
                }}
              >
                {t(`status.${id}`)}
              </Chip>
            ))}
          </Row>
        ) : null}
        {rows.includes("payment") ? (
          <Row label={t("gap.jw.row.payment")}>
            {PAYMENTS.map(([id, key]) => (
              <Chip key={id} on={filters.payment === id} onClick={() => pick("payment", id)}>
                {t(key)}
              </Chip>
            ))}
          </Row>
        ) : null}
        {rows.includes("assignee") ? (
          <Row label={t("gap.jw.row.given")}>
            <Chip on={!filters.assignee} onClick={() => set({ assignee: null })}>
              {t("gap.jw.assignee.any")}
            </Chip>
            {assignees.map((name) => (
              <Chip
                key={name}
                on={filters.assignee === name}
                onClick={() => pick("assignee", name)}
              >
                {name}
              </Chip>
            ))}
            <Chip on={filters.assignee === "none"} onClick={() => pick("assignee", "none")}>
              {t("gap.jw.assignee.none")}
            </Chip>
          </Row>
        ) : null}
        {rows.includes("when") ? (
          <Row label={t("gap.jw.row.when")}>
            {PERIODS.map((id) => (
              <Chip key={id} on={filters.period === id} onClick={() => pick("period", id)}>
                {t(`gap.jw.when.${id}`)}
              </Chip>
            ))}
            <Chip
              on={datesOn}
              onClick={() => {
                if (datesOn) set({ from: null, to: null });
                setDates(!datesOn);
              }}
            >
              {t("gap.jw.when.dates")}
            </Chip>
            {datesOn ? (
              <div style={DATES}>
                <label>
                  {t("gap.jw.when.from")}{" "}
                  <input
                    type="date"
                    style={DATE}
                    value={filters.from ?? ""}
                    onChange={(e) =>
                      e.target.value &&
                      set({ from: e.target.value, to: filters.to ?? e.target.value })
                    }
                  />
                </label>
                <label>
                  {t("gap.jw.when.to")}{" "}
                  <input
                    type="date"
                    style={DATE}
                    value={filters.to ?? ""}
                    onChange={(e) =>
                      e.target.value &&
                      set({ from: filters.from ?? e.target.value, to: e.target.value })
                    }
                  />
                </label>
              </div>
            ) : null}
          </Row>
        ) : null}
        {rows.includes("repeat") || rows.includes("confirmed") ? (
          <Row label={t("gap.jw.row.more")}>
            {rows.includes("repeat") ? (
              <Chip
                on={filters.repeat === true}
                onClick={() => set({ repeat: filters.repeat === true ? null : true })}
              >
                {t("gap.jw.more.repeat")}
              </Chip>
            ) : null}
            {rows.includes("confirmed") ? (
              <Chip
                on={filters.confirmed === false}
                onClick={() => set({ confirmed: filters.confirmed === false ? null : false })}
              >
                {t("gap.jw.more.confirmed")}
              </Chip>
            ) : null}
          </Row>
        ) : null}
        {rows.includes("sort") ? (
          <Row label={t("gap.jw.row.sort")}>
            {SORTS.map((id) => (
              <Chip key={id} on={filters.sort === id} onClick={() => pick("sort", id)}>
                {t(`gap.jw.sort.${id}`)}
              </Chip>
            ))}
          </Row>
        ) : null}
        {rows.includes("mine") ? (
          <>
            <label style={CHECK}>
              <input
                type="checkbox"
                style={CHECKBOX}
                checked={filters.assignee === "me"}
                onChange={(e) => set({ assignee: e.target.checked ? "me" : null })}
              />
              {t("gap.jw.mineOnly")}
            </label>
            <span style={NOTE}>{t("gap.jw.techNote")}</span>
          </>
        ) : null}
        <div style={FOOT}>
          <button type="button" style={CLEAR} onClick={() => onChange(clearFilters(filters))}>
            {t("gap.jw.clear")}
          </button>
          <WButton variant="primary" icon="check" onClick={() => setOpen(false)}>
            {t("gap.jw.show", { n: shown ?? 0 })}
          </WButton>
        </div>
      </Popover>
    </div>
  );
}
