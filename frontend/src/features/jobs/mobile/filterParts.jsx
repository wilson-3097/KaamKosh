// The search box, the Filter button, the chips of the active filters, the filter sheet and the
// "No jobs match" panel of the phone job lists. Styles are lifted from en-gap-jobs-filtered,
// en-gap-filter-sheet, en-gap-filter-empty and en-gap-tech-filter. Filters live in the page's URL
// through data/jobFilters.js, so Back and reload keep them.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MBottomSheet } from "@/components/ts/m/MSheet.jsx";
import { SERIF } from "@/components/ts/tokens.js";
import {
  activeChips,
  allowedFor,
  clearFilters,
  countActive,
  filtersFromParams,
  paramsFromFilters,
  rowsFor,
  withFilter,
} from "@/data/jobFilters.js";
import { useJobs } from "@/data/queries.js";
import { useLang, useT } from "@/i18n/index.jsx";
import { jobsCount, monthDay } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";

const SEARCH_ROW = { display: "flex", gap: "8px" };
const SEARCH_BOX = {
  flex: "1",
  minWidth: "0",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  height: "44px",
  padding: "0 12px",
  boxSizing: "border-box",
  border: "1px solid var(--line)",
  borderRadius: "999px",
  background: "var(--surface-subtle)",
};
const HIDDEN = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
};
const SEARCH_INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  fontFamily: "inherit",
  fontSize: "16px",
  background: "transparent",
};
// An icon: the count of active filters rides on its corner.
const FILTER_BUTTON = {
  position: "relative",
  flex: "none",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "44px",
  height: "44px",
  padding: "0",
  boxSizing: "border-box",
  borderRadius: "999px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  boxShadow: "var(--shadow-xs)",
  color: "var(--ink)",
  fontFamily: "inherit",
  textDecoration: "none",
  fontSize: "16px",
  fontWeight: "500",
  cursor: "pointer",
};
const FILTER_COUNT = {
  position: "absolute",
  top: "-4px",
  right: "-4px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "18px",
  height: "18px",
  borderRadius: "999px",
  background: "var(--primary)",
  color: "#ffffff",
  fontSize: "11px",
  fontWeight: "600",
};
const CHIP_ROW = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "36px",
  padding: "0 10px 0 12px",
  borderRadius: "999px",
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  cursor: "pointer",
};
const CHIP_COUNT = { fontSize: "15px", color: "var(--ink-muted)" };
const CHIP_CLEAR = {
  fontSize: "15px",
  fontWeight: "500",
  color: "var(--primary-text)",
  background: "none",
  border: "0",
  padding: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
const NONE_PANEL = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "14px",
  textAlign: "center",
  padding: "24px",
  borderRadius: "16px",
  background: "var(--primary-mist)",
};
const NONE_TITLE = { fontFamily: SERIF, fontSize: "32px", color: "var(--ink-display)" };
const NONE_LINE = { fontSize: "16px", color: "var(--ink-muted)" };

// The sheet.
const SHEET_BODY = { display: "flex", flexDirection: "column", gap: "18px" };
const SHEET_HEAD = { display: "flex", alignItems: "center", justifyContent: "space-between" };
const SHEET_TITLE = { margin: "0", fontSize: "22px", fontWeight: "600" };
const SHEET_CLEAR = {
  fontSize: "16px",
  fontWeight: "500",
  color: "var(--primary-text)",
  background: "none",
  border: "0",
  padding: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
const FIELDSET = {
  margin: "0",
  padding: "0",
  border: "0",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};
const LEGEND = {
  padding: "0",
  marginBottom: "8px",
  fontSize: "15px",
  fontWeight: "600",
  color: "var(--ink-muted)",
};
const OPTIONS = { display: "flex", flexWrap: "wrap", gap: "8px" };
const OPTION = {
  height: "40px",
  padding: "0 14px",
  borderRadius: "999px",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  cursor: "pointer",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  color: "var(--ink)",
};
const OPTION_ON = {
  ...OPTION,
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
};
const AMOUNTS = { display: "flex", gap: "10px" };
const AMOUNT_BOX = {
  flex: "1 1 0",
  minWidth: "0",
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  gap: "6px",
  height: "48px",
  padding: "0 12px",
  border: "1px solid var(--line-strong)",
  borderRadius: "8px",
  fontSize: "15px",
  color: "var(--ink-muted)",
};
const AMOUNT_INPUT = {
  flex: "1",
  minWidth: "0",
  width: "100%",
  border: "0",
  fontFamily: "inherit",
  fontSize: "16px",
  background: "transparent",
};
const TOGGLE_ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  minHeight: "48px",
  fontSize: "16px",
};
const TOGGLE_TRACK = {
  position: "relative",
  width: "48px",
  height: "28px",
  borderRadius: "999px",
  background: "var(--surface)",
  border: "1px solid var(--line-strong)",
  boxSizing: "border-box",
};
const TOGGLE_TRACK_ON = {
  ...TOGGLE_TRACK,
  background: "var(--primary)",
  border: "1px solid var(--primary)",
};
const TOGGLE_KNOB = {
  position: "absolute",
  top: "3px",
  left: "3px",
  width: "20px",
  height: "20px",
  borderRadius: "999px",
  background: "var(--line-strong)",
};
const TOGGLE_KNOB_ON = { ...TOGGLE_KNOB, left: "23px", background: "#ffffff" };
const CHECKBOX = { position: "absolute", opacity: "0", width: "1px", height: "1px" };
const SHEET_NOTE = { fontSize: "15px", lineHeight: "1.45", color: "var(--ink-muted)" };

/**
 * The page's filters and how to change them. Everything is in the URL (`replace` for the
 * search words so typing does not fill the history).
 */
export function useJobFilters() {
  const [params, setParams] = useSearchParams();
  const { me } = useSession();
  const role = me?.user?.role;
  const filters = useMemo(() => allowedFor(filtersFromParams(params), { role }), [params, role]);
  const set = useCallback(
    (next, { replace = false } = {}) => setParams(paramsFromFilters(next, params), { replace }),
    [params, setParams],
  );
  return { filters, set, role };
}

/** The text of a chip: "Payment: still owed", "With: Deepak", "Mine only". */
export function chipText(chip, t, lang, names = {}) {
  const label = t(`gap.jm.${chip.labelKey}`);
  let value = chip.valueKeys.map((key) => t(`gap.jm.${key.replace("filter.", "chip.")}`));
  if (chip.id === "status") {
    value = chip.valueKeys.map((key) =>
      t(`status.${key.slice("filter.status.".length)}`).toLowerCase(),
    );
  }
  if (chip.id === "mine") return value.join(", ");
  if (chip.id === "repeat" || chip.id === "confirmed") return value.join(", ");
  let text = value.join(", ");
  if (chip.text) text = chip.text;
  if (chip.id === "customer") text = names[chip.args.customer_id] ?? `#${chip.args.customer_id}`;
  if (chip.id === "when" && chip.args.from) {
    text = `${monthDay(lang, chip.args.from)} – ${monthDay(lang, chip.args.to)}`;
  }
  return `${label}: ${text}`;
}

/** The search box and the Filter button with the number of active rows. */
export function SearchBar({ filters, onSearch, onOpen }) {
  const t = useT();
  const [text, setText] = useState(filters.q ?? "");
  const last = useRef(filters.q ?? "");
  // The URL changed from elsewhere (Back, Clear filters): follow it.
  useEffect(() => {
    if ((filters.q ?? "") !== last.current) {
      last.current = filters.q ?? "";
      setText(last.current);
    }
  }, [filters.q]);
  useEffect(() => {
    if (text.trim() === last.current.trim()) return undefined;
    const id = setTimeout(() => {
      last.current = text;
      onSearch(text);
    }, 300);
    return () => clearTimeout(id);
  }, [text, onSearch]);
  const count = countActive(filters);
  return (
    <div style={SEARCH_ROW}>
      <label style={SEARCH_BOX}>
        <Icon name="search" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
        <span style={HIDDEN}>{t("gap.jm.search")}</span>
        <input
          type="search"
          value={text}
          placeholder={t("gap.jm.search.placeholder")}
          onChange={(event) => setText(event.target.value)}
          style={SEARCH_INPUT}
        />
      </label>
      <button
        type="button"
        data-part="filter-button"
        aria-label={count > 0 ? `${t("gap.jm.filter")} ${count}` : t("gap.jm.filter")}
        title={t("gap.jm.filter")}
        onClick={onOpen}
        style={FILTER_BUTTON}
      >
        <Icon name="filter" size={20} stroke="var(--ink)" strokeWidth={1.75} />
        {count > 0 ? (
          <span aria-hidden="true" style={FILTER_COUNT}>
            {count}
          </span>
        ) : null}
      </button>
    </div>
  );
}

/**
 * One chip per active filter, how many jobs are shown, and Clear. `shown` null while loading.
 * `names` maps a customer id to its name for the customer chip.
 */
export function ChipRow({ filters, role, shown, onChange, onClear, names, showClear = true }) {
  const t = useT();
  const { lang } = useLang();
  const chips = activeChips(filters, { role });
  if (chips.length === 0 && !filters.q) return null;
  return (
    <div style={CHIP_ROW} data-part="chips">
      {chips.map((chip) => {
        const text = chipText(chip, t, lang, names);
        return (
          <button
            key={chip.id}
            type="button"
            aria-label={t("gap.jm.chip.remove", { chip: text })}
            onClick={() => onChange(chip.remove)}
            style={CHIP}
          >
            {text}
            <Icon name="x" size={14} stroke="var(--primary-text)" strokeWidth={2} />
          </button>
        );
      })}
      {shown === null ? null : <span style={CHIP_COUNT}>{jobsCount(lang, shown)}</span>}
      {showClear && chips.length > 0 ? (
        <button type="button" onClick={onClear} style={CHIP_CLEAR}>
          {t("gap.jm.clear")}
        </button>
      ) : null}
    </div>
  );
}

/** "No jobs match" with Clear filters (en-gap-filter-empty). */
export function NoMatch({ onClear }) {
  const t = useT();
  return (
    <div style={NONE_PANEL} data-part="no-match">
      <span style={NONE_TITLE}>{t("gap.jm.none.title")}</span>
      <span style={NONE_LINE}>{t("gap.jm.none.line")}</span>
      <MButton icon="x" onClick={onClear}>
        {t("gap.jm.none.clear")}
      </MButton>
    </div>
  );
}

function Options({ legend, children }) {
  return (
    <fieldset style={FIELDSET}>
      <legend style={LEGEND}>{legend}</legend>
      <div style={OPTIONS}>{children}</div>
    </fieldset>
  );
}

function Option({ on, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={on ? "true" : "false"}
      onClick={onClick}
      style={on ? OPTION_ON : OPTION}
    >
      {children}
    </button>
  );
}

function Toggle({ on, onChange, children }) {
  return (
    <label style={TOGGLE_ROW}>
      <span style={{ flex: "1" }}>{children}</span>
      <span style={on ? TOGGLE_TRACK_ON : TOGGLE_TRACK}>
        <span style={on ? TOGGLE_KNOB_ON : TOGGLE_KNOB} />
      </span>
      <input
        type="checkbox"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
        style={CHECKBOX}
      />
    </label>
  );
}

const STATUSES = ["new", "in_progress", "waiting_parts", "completed"];
const PAYMENTS = ["unpaid", "partial", "paid", "due"];
const PERIODS = ["today", "yesterday", "week", "month"];
const SORTS = [
  "newest",
  "oldest",
  "amount_high",
  "amount_low",
  "due_high",
  "profit_high",
  "profit_low",
];

/**
 * The Filter sheet. It edits a copy; "Show N jobs" applies it (N is the live answer for the
 * copy). `people` are the names of the people jobs are given to.
 */
export function FilterSheet({ open, onClose, filters, onApply, role, people }) {
  const t = useT();
  const { lang } = useLang();
  const titleId = useId();
  const [draft, setDraft] = useState(filters);
  const [datesOpen, setDatesOpen] = useState(false);
  useEffect(() => {
    if (open) {
      setDraft(filters);
      setDatesOpen(Boolean(filters.from));
    }
  }, [open, filters]);
  const rows = rowsFor({ role });
  const preview = useJobs(draft);
  const shown = preview.data?.shown ?? null;
  const pick = (patch) => setDraft((d) => withFilter(d, patch));
  const toggleStatus = (status) => {
    const have = draft.status ?? [];
    const next = have.includes(status) ? have.filter((s) => s !== status) : [...have, status];
    pick({ status: next.length > 0 ? next : null });
  };
  const has = (row) => rows.includes(row);
  return (
    <MBottomSheet open={open} onClose={onClose} labelledBy={titleId}>
      <div style={SHEET_BODY} data-part="filter-sheet">
        <div style={SHEET_HEAD}>
          <h2 id={titleId} style={SHEET_TITLE}>
            {t("gap.jm.filter")}
          </h2>
          <button type="button" onClick={() => setDraft(clearFilters(draft))} style={SHEET_CLEAR}>
            {t("gap.jm.clear")}
          </button>
        </div>
        {has("status") ? (
          <Options legend={t("gap.jm.sheet.status")}>
            {STATUSES.map((status) => (
              <Option
                key={status}
                on={draft.status?.includes(status)}
                onClick={() => toggleStatus(status)}
              >
                {t(`status.${status}`)}
              </Option>
            ))}
          </Options>
        ) : null}
        {has("payment") ? (
          <Options legend={t("gap.jm.sheet.payment")}>
            {PAYMENTS.map((payment) => (
              <Option
                key={payment}
                on={draft.payment === payment}
                onClick={() => pick({ payment: draft.payment === payment ? null : payment })}
              >
                {t(`gap.jm.sheet.payment.${payment}`)}
              </Option>
            ))}
          </Options>
        ) : null}
        {has("assignee") ? (
          <Options legend={t("gap.jm.sheet.assignee")}>
            <Option on={!draft.assignee} onClick={() => pick({ assignee: null })}>
              {t("gap.jm.sheet.anyone")}
            </Option>
            {people.map((name) => (
              <Option
                key={name}
                on={draft.assignee === name}
                onClick={() => pick({ assignee: name })}
              >
                {name}
              </Option>
            ))}
            <Option on={draft.assignee === "none"} onClick={() => pick({ assignee: "none" })}>
              {t("gap.jm.sheet.nobody")}
            </Option>
          </Options>
        ) : null}
        {has("when") ? (
          <Options legend={t("gap.jm.sheet.when")}>
            {PERIODS.map((period) => (
              <Option
                key={period}
                on={draft.period === period}
                onClick={() => {
                  setDatesOpen(false);
                  pick({ period: draft.period === period ? null : period, from: null, to: null });
                }}
              >
                {t(`gap.jm.sheet.period.${period}`)}
              </Option>
            ))}
            <Option on={datesOpen || Boolean(draft.from)} onClick={() => setDatesOpen((v) => !v)}>
              {t("gap.jm.sheet.dates")}
            </Option>
          </Options>
        ) : null}
        {has("when") && datesOpen ? (
          <div style={AMOUNTS}>
            <label style={AMOUNT_BOX}>
              <input
                type="date"
                aria-label={t("gap.jm.sheet.dateFrom")}
                value={draft.from ?? ""}
                onChange={(event) =>
                  pick({ from: event.target.value, to: draft.to ?? event.target.value })
                }
                style={AMOUNT_INPUT}
              />
            </label>
            <label style={AMOUNT_BOX}>
              <input
                type="date"
                aria-label={t("gap.jm.sheet.dateTo")}
                value={draft.to ?? ""}
                onChange={(event) =>
                  pick({ to: event.target.value, from: draft.from ?? event.target.value })
                }
                style={AMOUNT_INPUT}
              />
            </label>
          </div>
        ) : null}
        {has("amount") ? (
          <fieldset style={FIELDSET}>
            <legend style={LEGEND}>{t("gap.jm.sheet.amount")}</legend>
            <div style={AMOUNTS}>
              <AmountBox
                label={t("gap.jm.sheet.from")}
                aria={t("gap.jm.sheet.fromLabel")}
                value={draft.min_amount}
                onChange={(value) => pick({ min_amount: value })}
              />
              <AmountBox
                label={t("gap.jm.sheet.to")}
                aria={t("gap.jm.sheet.toLabel")}
                value={draft.max_amount}
                onChange={(value) => pick({ max_amount: value })}
              />
            </div>
          </fieldset>
        ) : null}
        {has("repeat") ? (
          <Toggle on={draft.repeat === true} onChange={(on) => pick({ repeat: on ? true : null })}>
            {t("gap.jm.sheet.repeat")}
          </Toggle>
        ) : null}
        {has("confirmed") ? (
          <Toggle
            on={draft.confirmed === false}
            onChange={(on) => pick({ confirmed: on ? false : null })}
          >
            {t("gap.jm.sheet.confirmed")}
          </Toggle>
        ) : null}
        {has("mine") ? (
          <Toggle
            on={draft.assignee === "me"}
            onChange={(on) => pick({ assignee: on ? "me" : null })}
          >
            {t("gap.jm.sheet.mine")}
          </Toggle>
        ) : null}
        {has("sort") ? (
          <Options legend={t("gap.jm.sheet.sort")}>
            {SORTS.map((sort) => (
              <Option
                key={sort}
                on={(draft.sort ?? "newest") === sort}
                onClick={() => pick({ sort: sort === "newest" ? null : sort })}
              >
                {t(`gap.jm.sheet.sort.${sort}`)}
              </Option>
            ))}
          </Options>
        ) : null}
        {role === "technician" ? (
          <span style={SHEET_NOTE}>{t("gap.jm.sheet.techNote")}</span>
        ) : null}
        <div style={{ display: "flex" }}>
          <MButton
            icon="check"
            flex
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            {t("gap.jm.show", { count: shown === null ? "" : jobsCount(lang, shown) }).trim()}
          </MButton>
        </div>
      </div>
    </MBottomSheet>
  );
}

function AmountBox({ label, aria, value, onChange }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  useEffect(() => {
    setText(value === undefined ? "" : String(value));
  }, [value]);
  return (
    <label style={AMOUNT_BOX}>
      {label}
      <input
        type="text"
        inputMode="numeric"
        aria-label={aria}
        value={text}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 9);
          setText(digits);
          onChange(digits === "" ? null : Number(digits));
        }}
        style={AMOUNT_INPUT}
      />
    </label>
  );
}
