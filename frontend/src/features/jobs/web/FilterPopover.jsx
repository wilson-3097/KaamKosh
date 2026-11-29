// The Filter button beside the search box and the panel it opens: the filters on the left, the choices of the one
// picked on the right (with a search of their own), and Reset all, Cancel and Apply at the bottom. Choices are held
// in the panel until Apply writes them to the page address (?status=&payment=&assignee=&period=&repeat=&confirmed=
// &sort=&customer_id=), so a link can be shared and Back walks through the filters. The rows come from rowsFor.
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
const PANEL = {
  position: "absolute",
  top: "48px",
  right: "0",
  zIndex: "3",
  width: "min(600px, calc(100vw - 48px))",
  maxWidth: "calc(100vw - 48px)",
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  boxShadow: "var(--shadow-md)",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  fontSize: "14px",
};
const BODY = {
  display: "flex",
  height: "min(340px, calc(100vh - 300px))",
  minHeight: "200px",
};
const LEFT = {
  width: "200px",
  flex: "none",
  borderRight: "1px solid var(--line)",
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
};
const CAT = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  width: "100%",
  padding: "12px 14px 12px 17px",
  border: "0",
  borderLeft: "3px solid transparent",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  textAlign: "left",
  cursor: "pointer",
};
const CAT_ON = {
  ...CAT,
  borderLeft: "3px solid var(--primary)",
  background: "var(--surface-subtle)",
  fontWeight: "600",
};
const CAT_LABEL = { flex: "1" };
const BADGE = {
  minWidth: "20px",
  height: "20px",
  padding: "0 6px",
  boxSizing: "border-box",
  borderRadius: "999px",
  background: "var(--primary)",
  color: "#ffffff",
  fontSize: "12px",
  fontWeight: "600",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};
const RIGHT = { flex: "1", minWidth: "0", display: "flex", flexDirection: "column" };
const FIND = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "0 14px",
  height: "44px",
  flex: "none",
  borderBottom: "1px solid var(--line)",
};
const FIND_INPUT = {
  flex: "1",
  minWidth: "0",
  border: "0",
  outline: "none",
  background: "transparent",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
};
const OPTIONS = { flex: "1", overflowY: "auto", padding: "6px 0" };
const OPTION = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "9px 16px",
  cursor: "pointer",
  fontSize: "14px",
  color: "var(--ink)",
};
const CHECKBOX = { width: "18px", height: "18px", accentColor: "var(--primary)", flex: "none" };
const FOOT = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "12px 16px",
  borderTop: "1px solid var(--line)",
};
const RESET = {
  marginRight: "auto",
  fontSize: "14px",
  fontWeight: "500",
  color: "var(--ink-muted)",
  background: "transparent",
  border: "0",
  padding: "0",
  fontFamily: "inherit",
  cursor: "pointer",
};
const NOTE = { fontSize: "12px", color: "var(--ink-muted)", padding: "6px 16px" };
const EMPTY = { padding: "14px 16px", color: "var(--ink-muted)" };
const DATES = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  padding: "2px 16px 10px 46px",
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
// What a job brought in: under 500, 500 to 2,000, over 2,000 (min and max are rupees, both ends included).
const AMOUNTS = [
  ["under", null, 499],
  ["mid", 500, 2000],
  ["over", 2001, null],
];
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
 * FilterPopover({ filters, onChange, who, shown, assignees, customers })
 * `filters`: the filter object on screen; `onChange(next)` writes it to the address (on Apply). `who`: the
 * session's `me.user` (its role picks the filters). `assignees`: names for "Given to" (a manager).
 * `customers`: `[{ id, name }]` for "Customer".
 */
export default function FilterPopover({ filters, onChange, who, assignees = [], customers = [] }) {
  const t = useT();
  const anchor = useRef(null);
  const panel = useRef(null);
  const dialog = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const [cat, setCat] = useState(null);
  const [find, setFind] = useState("");
  const [dates, setDates] = useState(false);
  const rows = rowsFor(who);
  const active = countActive(filters);
  const set = (patch) => setDraft((d) => withFilter(d, patch));
  const pick = (key, value) => set({ [key]: draft[key] === value ? null : value });
  const status = draft.status ?? [];
  const datesOn = dates || Boolean(draft.from);

  // Each filter, with the choices it offers: `on` says whether a choice is ticked, `flip` ticks or unticks it.
  const cats = [];
  if (rows.includes("status"))
    cats.push({
      id: "status",
      label: t("gap.jw.row.status"),
      n: status.length,
      options: STATUSES.map((id) => ({
        id,
        label: t(`status.${id}`),
        on: status.includes(id),
        flip: () => {
          const next = status.includes(id) ? status.filter((x) => x !== id) : [...status, id];
          set({ status: next.length > 0 ? next : null });
        },
      })),
    });
  if (rows.includes("payment"))
    cats.push({
      id: "payment",
      label: t("gap.jw.row.payment"),
      n: draft.payment ? 1 : 0,
      options: PAYMENTS.map(([id, key]) => ({
        id,
        label: t(key),
        on: draft.payment === id,
        flip: () => pick("payment", id),
      })),
    });
  if (rows.includes("assignee"))
    cats.push({
      id: "assignee",
      label: t("gap.jw.row.given"),
      n: draft.assignee ? 1 : 0,
      options: [
        ...assignees.map((name) => ({
          id: name,
          label: name,
          on: draft.assignee === name,
          flip: () => pick("assignee", name),
        })),
        {
          id: "none",
          label: t("gap.jw.assignee.none"),
          on: draft.assignee === "none",
          flip: () => pick("assignee", "none"),
        },
      ],
    });
  if (rows.includes("customer") && customers.length > 0)
    cats.push({
      id: "customer",
      label: t("gap.jw.row.customer"),
      n: draft.customer_id ? 1 : 0,
      options: customers.map((c) => ({
        id: String(c.id),
        label: c.name,
        on: draft.customer_id === c.id,
        flip: () => set({ customer_id: draft.customer_id === c.id ? null : c.id }),
      })),
    });
  if (rows.includes("when"))
    cats.push({
      id: "when",
      label: t("gap.jw.row.when"),
      n: draft.period || draft.from ? 1 : 0,
      options: [
        ...PERIODS.map((id) => ({
          id,
          label: t(`gap.jw.when.${id}`),
          on: draft.period === id,
          flip: () => pick("period", id),
        })),
        {
          id: "dates",
          label: t("gap.jw.when.dates"),
          on: datesOn,
          flip: () => {
            if (datesOn) set({ from: null, to: null });
            setDates(!datesOn);
          },
        },
      ],
    });
  if (rows.includes("amount"))
    cats.push({
      id: "amount",
      label: t("gap.jw.row.amount"),
      n: draft.min_amount !== undefined || draft.max_amount !== undefined ? 1 : 0,
      options: AMOUNTS.map(([id, min, max]) => {
        const on =
          draft.min_amount === (min ?? undefined) && draft.max_amount === (max ?? undefined);
        return {
          id,
          label: t(`gap.jw.amount.${id}`),
          on,
          flip: () =>
            set(on ? { min_amount: null, max_amount: null } : { min_amount: min, max_amount: max }),
        };
      }),
    });
  if (rows.includes("repeat") || rows.includes("confirmed"))
    cats.push({
      id: "more",
      label: t("gap.jw.row.more"),
      n: (draft.repeat !== undefined ? 1 : 0) + (draft.confirmed === false ? 1 : 0),
      options: [
        rows.includes("repeat") && {
          id: "repeat",
          label: t("gap.jw.more.repeat"),
          on: draft.repeat === true,
          flip: () => set({ repeat: draft.repeat === true ? null : true }),
        },
        rows.includes("repeat") && {
          id: "first",
          label: t("gap.jw.more.first"),
          on: draft.repeat === false,
          flip: () => set({ repeat: draft.repeat === false ? null : false }),
        },
        rows.includes("confirmed") && {
          id: "confirmed",
          label: t("gap.jw.more.confirmed"),
          on: draft.confirmed === false,
          flip: () => set({ confirmed: draft.confirmed === false ? null : false }),
        },
      ].filter(Boolean),
    });
  if (rows.includes("sort"))
    cats.push({
      id: "sort",
      label: t("gap.jw.row.sort"),
      n: draft.sort ? 1 : 0,
      options: SORTS.map((id) => ({
        id,
        label: t(`gap.jw.sort.${id}`),
        on: draft.sort === id,
        flip: () => pick("sort", id),
      })),
    });
  if (rows.includes("mine"))
    cats.push({
      id: "mine",
      label: t("gap.jw.mineOnly"),
      n: draft.assignee === "me" ? 1 : 0,
      note: t("gap.jw.techNote"),
      options: [
        {
          id: "me",
          label: t("gap.jw.mineOnly"),
          on: draft.assignee === "me",
          flip: () => set({ assignee: draft.assignee === "me" ? null : "me" }),
        },
      ],
    });

  const here = cats.find((c) => c.id === cat) ?? cats[0];
  const shownOptions = (here?.options ?? []).filter((o) =>
    o.label.toLowerCase().includes(find.trim().toLowerCase()),
  );

  function show() {
    setDraft(filters);
    setCat(null);
    setFind("");
    setDates(false);
    setOpen(true);
  }

  return (
    <div style={{ position: "relative" }}>
      <button
        ref={anchor}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open ? "true" : "false"}
        aria-controls={open ? dialog : undefined}
        style={open ? { ...BUTTON, borderColor: "var(--primary)" } : BUTTON}
        onClick={() => (open ? setOpen(false) : show())}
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
        style={PANEL}
      >
        <div ref={panel} style={BODY}>
          <div style={LEFT} role="tablist" aria-orientation="vertical">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={here?.id === c.id ? "true" : "false"}
                style={here?.id === c.id ? CAT_ON : CAT}
                onClick={() => {
                  setCat(c.id);
                  setFind("");
                }}
              >
                <span style={CAT_LABEL}>{c.label}</span>
                {c.n > 0 ? <span style={BADGE}>{c.n}</span> : null}
                <Icon name="chevron-right" size={16} stroke="var(--ink-muted)" strokeWidth={2} />
              </button>
            ))}
          </div>
          <div style={RIGHT}>
            <div style={FIND}>
              <Icon name="search" size={18} stroke="var(--ink-muted)" strokeWidth={1.75} />
              <input
                type="text"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder={t("gap.jw.find")}
                aria-label={t("gap.jw.find")}
                style={FIND_INPUT}
              />
            </div>
            <div style={OPTIONS}>
              {shownOptions.length === 0 ? <div style={EMPTY}>{t("gap.jw.noOption")}</div> : null}
              {shownOptions.map((o) => (
                <div key={o.id}>
                  <label style={OPTION}>
                    <input type="checkbox" style={CHECKBOX} checked={o.on} onChange={o.flip} />
                    {o.label}
                  </label>
                  {here?.id === "when" && o.id === "dates" && datesOn ? (
                    <div style={DATES}>
                      <label>
                        {t("gap.jw.when.from")}{" "}
                        <input
                          type="date"
                          style={DATE}
                          value={draft.from ?? ""}
                          onChange={(e) =>
                            e.target.value &&
                            set({ from: e.target.value, to: draft.to ?? e.target.value })
                          }
                        />
                      </label>
                      <label>
                        {t("gap.jw.when.to")}{" "}
                        <input
                          type="date"
                          style={DATE}
                          value={draft.to ?? ""}
                          onChange={(e) =>
                            e.target.value &&
                            set({ from: draft.from ?? e.target.value, to: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  ) : null}
                </div>
              ))}
              {here?.note ? <div style={NOTE}>{here.note}</div> : null}
            </div>
          </div>
        </div>
        <div style={FOOT}>
          <button type="button" style={RESET} onClick={() => setDraft(clearFilters(draft))}>
            {t("gap.jw.clear")}
          </button>
          <WButton variant="secondary" onClick={() => setOpen(false)}>
            {t("action.cancel")}
          </WButton>
          <WButton
            variant="primary"
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
          >
            {t("gap.jw.apply")}
          </WButton>
        </div>
      </Popover>
    </div>
  );
}
