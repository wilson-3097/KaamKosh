// Suggestion chips for the person's kind (solo: own work and customers, team: shop). One tap asks the
// question (a mic icon says it can be spoken too). A chip whose question came back with no answer
// turns into a dashed "Needs data" chip. (A technician has no Ask: the shop's money is the manager's.)
import { Icon } from "@/components/ts/Icon.jsx";
import { ScrollRow } from "@/components/ts/ScrollRow.tsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

// the words are ask.ex.<kind>.<id>.title and .q
const SETS = {
  solo: ["solo.earned", "solo.owed", "solo.profit", "solo.customers"],
  team: ["team.earned", "team.techs", "team.owed", "team.profit"],
};
// the Community questions (strings/askCommunity.js), the same for everyone
const COMMUNITY = ["community.rate", "community.jobs", "community.parts"];

const ROW = { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" };
// one 44px row that scrolls sideways on the phone (ScrollRow bleeds 16px to the edge)
const ROW_SCROLL = { alignItems: "center", flex: "none" };
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  flex: "none",
  height: "44px",
  padding: "0 14px",
  borderRadius: "var(--r-pill, 999px)",
  border: "1px solid var(--line-a)",
  background: "var(--card, var(--surface))",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "600",
  whiteSpace: "nowrap",
  cursor: "pointer",
};
const CHIP_ON = {
  background: "var(--neem)",
  color: "var(--neem-ink)",
  borderColor: "var(--neem)",
};
const CHIP_NEEDS = {
  ...CHIP,
  borderStyle: "dashed",
  boxShadow: "none",
  background: "none",
  color: "var(--muted, var(--ink-muted))",
  cursor: "default",
};
const BADGE = {
  padding: "2px 8px",
  borderRadius: "var(--r-pill, 999px)",
  fontSize: "12px",
  fontWeight: "700",
  background: "var(--warning-soft)",
  color: "var(--warning-text)",
};

/**
 * @param {{ onPick: (text: string) => void, busy?: boolean, scroll?: boolean,
 *   asked?: string|null, needs?: Set<string> }} props
 * `asked`: the question last sent (its chip is lit); `needs`: questions that had no answer.
 */
export default function Examples({ onPick, busy = false, scroll = false, asked = null, needs }) {
  const t = useT();
  const { me } = useSession();
  const kind = me?.shop?.kind === "team" ? "team" : "solo";
  const chips = (
    <>
      {[...SETS[kind], ...COMMUNITY].map((id) => {
        const question = t(`ask.ex.${id}.q`);
        const title = t(`ask.ex.${id}.title`);
        if (needs?.has(question)) {
          return (
            <span key={id} aria-disabled="true" title={question} style={CHIP_NEEDS}>
              {title}
              <span style={BADGE}>{t("r3.ask.needsData")}</span>
            </span>
          );
        }
        const on = asked === question;
        return (
          <button
            key={id}
            type="button"
            disabled={busy}
            aria-pressed={on}
            title={question}
            onClick={() => onPick(question)}
            style={on ? { ...CHIP, ...CHIP_ON } : CHIP}
          >
            <Icon
              name="mic"
              size={17}
              stroke={on ? "currentColor" : "var(--neem-text)"}
              strokeWidth={1.8}
            />
            {title}
          </button>
        );
      })}
    </>
  );
  return scroll ? (
    <ScrollRow label={t("r3.ask.chips")} gap={8} style={ROW_SCROLL}>
      {chips}
    </ScrollRow>
  ) : (
    <section aria-label={t("r3.ask.chips")} style={ROW}>
      {chips}
    </section>
  );
}
