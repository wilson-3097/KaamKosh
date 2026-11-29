// Example questions as cards, for the person's kind: a solo worker's own work and customers, a manager's team
// and shop. A tap asks the question. (A technician has no Ask: the shop's money is the manager's.)
import { Icon } from "@/components/ts/Icon.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";

// [id, icon]: the words are ask.ex.<kind>.<id>.title and .q
const SETS = {
  solo: [
    ["earned", "indian-rupee"],
    ["owed", "clock"],
    ["profit", "wallet"],
    ["customers", "user"],
  ],
  team: [
    ["earned", "indian-rupee"],
    ["techs", "users"],
    ["owed", "clock"],
    ["profit", "wallet"],
  ],
};

const GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "10px",
};
const CARD = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "6px",
  padding: "14px",
  textAlign: "left",
  border: "1px solid var(--line)",
  borderRadius: "12px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  cursor: "pointer",
};
const TITLE = { fontSize: "15px", fontWeight: "600" };
const QUESTION = { fontSize: "14px", color: "var(--ink-muted)", lineHeight: "1.4" };
const HEAD = { fontSize: "14px", fontWeight: "500", color: "var(--ink-muted)", margin: "0" };

/** @param {{ onPick: (text: string) => void, busy?: boolean }} props */
export default function Examples({ onPick, busy = false }) {
  const t = useT();
  const { me } = useSession();
  const kind = me?.shop?.kind === "team" ? "team" : "solo";
  return (
    <section
      aria-label={t("ask.ex.title")}
      style={{ display: "flex", flexDirection: "column", gap: "10px" }}
    >
      <h2 style={HEAD}>{t("ask.ex.title")}</h2>
      <div style={GRID}>
        {SETS[kind].map(([id, icon]) => {
          const question = t(`ask.ex.${kind}.${id}.q`);
          return (
            <button
              key={id}
              type="button"
              disabled={busy}
              onClick={() => onPick(question)}
              className="kk-btn-reset kk-hover-surface"
              style={CARD}
            >
              <Icon name={icon} size={18} stroke="var(--primary)" strokeWidth={1.75} />
              <span style={TITLE}>{t(`ask.ex.${kind}.${id}.title`)}</span>
              <span style={QUESTION}>{question}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
