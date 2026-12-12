// The chips under the toolbar, one per active filter, and the count of jobs shown (en-gap-web-filter,
// en-gap-web-filter-empty). The x on a chip removes that filter from the address.
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";

const ROW = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" };
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "30px",
  padding: "0 8px 0 10px",
  borderRadius: "999px",
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  fontSize: "13px",
  fontWeight: "500",
  fontFamily: "inherit",
  cursor: "pointer",
};
const COUNT = { fontSize: "13px", color: "var(--ink-muted)" };

/** The words of a chip: "Payment: still owed". `names` maps a customer id to a name. */
export function chipText(t, chip, names) {
  // `bill` is the phone sheet's chip too: its words are shared (gap.jm.*).
  const label = t(chip.id === "bill" ? "gap.jm.filter.bill" : `gap.jw.chip.${chip.id}`);
  const values = [];
  for (const key of chip.valueKeys) values.push(t(chipValueKey(key)).toLocaleLowerCase());
  if (chip.text) values.push(chip.text);
  if (chip.id === "customer")
    values.push(names?.[chip.args.customer_id] ?? `#${chip.args.customer_id}`);
  if (chip.id === "when" && chip.args.from) values.push(`${chip.args.from} – ${chip.args.to}`);
  return values.length > 0 ? `${label}: ${values.join(", ")}` : label;
}

// The value words of a chip (SEAM's filter.* names) live in this unit's own keys.
function chipValueKey(key) {
  const [, group, value] = key.split(".");
  if (group === "status") return `status.${value}`;
  if (group === "payment") {
    return {
      unpaid: "gap.jw.pay.unpaid",
      partial: "pay.partial",
      paid: "pay.paid",
      due: "gap.jw.pay.due",
    }[value];
  }
  if (group === "bill") return "gap.jm.chip.bill.none";
  if (group === "assignee") return `gap.jw.assignee.${value}`;
  if (group === "period") return `gap.jw.when.${value}`;
  if (group === "sort") return `gap.jw.sort.${value}`;
  return `gap.jw.chip.${value}`; // repeat, confirmed: yes or no
}

/** FilterChips({ chips, shown, names, onRemove }): `onRemove(chip.remove)` writes the address. */
export default function FilterChips({ chips, shown, names, onRemove }) {
  const t = useT();
  return (
    <div style={ROW}>
      {chips.map((chip) => {
        const text = chipText(t, chip, names);
        return (
          <button
            key={chip.id}
            type="button"
            data-chip={chip.id}
            aria-label={t("gap.jw.chip.remove", { chip: text })}
            style={CHIP}
            onClick={() => onRemove(chip.remove)}
          >
            {text}
            <Icon name="x" size={12} stroke="var(--primary-text)" strokeWidth={2} />
          </button>
        );
      })}
      <span style={COUNT}>{t("gap.jw.count", { n: shown ?? 0 })}</span>
    </div>
  );
}
