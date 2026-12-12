// Web filters and fields above a list. Lifted from en-web-imran-jobs (toolbar, filter pills with
// counts, search field), en-web-meena-board (Table / Board view switch), en-web-imran-menu
// (the language segmented control, equal-width) and en-web-imran-hisaab (month select).
import { Icon } from "@/components/ts/Icon.jsx";
import { VisuallyHidden } from "@/components/ts/VisuallyHidden.jsx";

// en-web-imran-jobs: pills left, search right; both wrap.
const TOOLBAR = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
};
const PILL_ROW = { display: "flex", flexWrap: "wrap", gap: "4px" };

const PILL_ACTIVE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "36px",
  padding: "0 14px",
  borderRadius: "999px",
  boxSizing: "border-box",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  border: "1px solid var(--primary-line)",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  whiteSpace: "nowrap",
  fontFamily: "inherit",
  cursor: "pointer",
};
const PILL = {
  ...PILL_ACTIVE,
  background: "transparent",
  color: "var(--ink-muted)",
  border: "1px solid transparent",
};
const COUNT_ACTIVE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "22px",
  height: "20px",
  padding: "0 6px",
  boxSizing: "border-box",
  borderRadius: "999px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontSize: "12px",
  fontWeight: "600",
};
const COUNT = { ...COUNT_ACTIVE, background: "var(--surface-subtle)", color: "var(--ink-muted)" };

// en-web-meena-board: an inline tray of icon + label tabs.
const VIEW_TRAY = {
  display: "inline-flex",
  gap: "2px",
  padding: "4px",
  borderRadius: "8px",
  background: "var(--surface-subtle)",
  border: "1px solid var(--line-a)",
};
const VIEW_ON = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 12px",
  borderRadius: "6px",
  boxSizing: "border-box",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
  border: "0",
  fontSize: "14px",
  fontWeight: "500",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
// Drawn as an <a>; as a <button> it takes the two button declarations, like VIEW_ON.
const VIEW_OFF = {
  ...VIEW_ON,
  background: "transparent",
  boxShadow: "none",
  color: "var(--ink-muted)",
};
// en-web-imran-menu: a full-width tray of equal text buttons.
const FILL_TRAY = { ...VIEW_TRAY, display: "flex" };
const FILL_ON = {
  flex: "1",
  height: "32px",
  borderRadius: "6px",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "600",
  cursor: "pointer",
  background: "var(--surface)",
  color: "var(--ink)",
  boxShadow: "var(--shadow-xs)",
};
const FILL_OFF = {
  ...FILL_ON,
  background: "transparent",
  color: "var(--ink-muted)",
  boxShadow: "none",
};

const SEARCH = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  background: "var(--surface)",
  // wide enough for "Search customer or work" in every language
  minWidth: "280px",
  flexShrink: 0,
};
const SEARCH_INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--ink)",
  background: "transparent",
};
// No box-sizing on purpose: 40px + 2px border = 42px tall, as drawn.
const MONTH = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  height: "40px",
  padding: "0 12px",
  border: "1px solid var(--line)",
  borderRadius: "8px",
  boxShadow: "var(--shadow-xs)",
  fontSize: "14px",
  fontWeight: "500",
};
const MONTH_SELECT = {
  border: "0",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink)",
};

/** WToolbar({ children }): the wrapping row above a table (pills left, search right). */
export function WToolbar({ children }) {
  return <div style={TOOLBAR}>{children}</div>;
}

/** WPillRow({ children }): the wrapping row of WFilterPills, 4px apart. */
export function WPillRow({ children }) {
  return <div style={PILL_ROW}>{children}</div>;
}

/**
 * WFilterPill({ active = false, count, onClick, children, ...rest })
 * A <button type="button" aria-pressed> with the label then a count chip (drawn when `count` is
 * not null or undefined; 0 is drawn).
 */
export function WFilterPill({ active = false, count, onClick, children, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={active ? "true" : "false"}
      className={active ? undefined : "kk-hover-surface"}
      style={active ? PILL_ACTIVE : PILL}
      onClick={onClick}
    >
      {children}
      {count !== undefined && count !== null ? (
        <span style={active ? COUNT_ACTIVE : COUNT}>{count}</span>
      ) : null}
    </button>
  );
}

/**
 * WSegmented({ items, value, onChange, label, variant = "view" })
 * items: [{ value, label, icon? }]. A role="group" tray named by `label`; one <button
 * type="button" aria-pressed> per item; a tap calls onChange(item.value) (also on the pressed one).
 * variant "view": inline tray, icon 16px (stroke width 1.75) + label, 500 weight (Table / Board).
 * variant "fill": full-width tray, equal text buttons, 600 weight (the account menu's language).
 */
export function WSegmented({ items, value, onChange, label, variant = "view" }) {
  const fill = variant === "fill";
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> brings a border, padding and a min-width the artboard does not draw
    <div role="group" aria-label={label} style={fill ? FILL_TRAY : VIEW_TRAY}>
      {items.map((item) => {
        const on = item.value === value;
        const look = fill ? (on ? FILL_ON : FILL_OFF) : on ? VIEW_ON : VIEW_OFF;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={on ? "true" : "false"}
            className={on ? undefined : "kk-hover-surface"}
            style={look}
            onClick={() => onChange?.(item.value)}
          >
            {!fill && item.icon ? (
              <Icon
                name={item.icon}
                size={16}
                stroke={on ? "var(--ink)" : "var(--ink-muted)"}
                strokeWidth={1.75}
              />
            ) : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps })
 * A <label class="kk-field"> holding the search icon, the hidden `label` and an
 * <input type="search">. onChange(nextText). placeholder defaults to `label`.
 */
export function WSearchField({ value, onChange, label, placeholder, inputRef, ...inputProps }) {
  return (
    <label className="kk-field" style={SEARCH}>
      <Icon name="search" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
      <VisuallyHidden>{label}</VisuallyHidden>
      <input
        {...inputProps}
        ref={inputRef}
        type="search"
        placeholder={placeholder ?? label}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        style={SEARCH_INPUT}
      />
    </label>
  );
}

/**
 * WMonthSelect({ value, onChange, options, label })
 * options: [{ value, label }] newest first. A <label class="kk-field"> with the calendar icon, the
 * hidden `label` and a native <select>; onChange(nextValue).
 */
export function WMonthSelect({ value, onChange, options, label }) {
  return (
    <label className="kk-field" style={MONTH}>
      <Icon name="calendar" size={16} stroke="var(--ink)" strokeWidth={1.75} />
      <VisuallyHidden>{label}</VisuallyHidden>
      <select
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        style={MONTH_SELECT}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
