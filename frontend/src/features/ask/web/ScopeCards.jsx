// The side column of the web Ask page (en-web-imran-ask): what the assistant can answer and what
// is out of scope, and the card that says the numbers are the Hisaab numbers.
import { Icon } from "@/components/ts/Icon.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { useT } from "@/i18n/index.jsx";

const LIST = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};
const ITEM = { display: "flex", gap: "8px", fontSize: "14px", lineHeight: "1.5" };
const LABEL = { fontSize: "13px", fontWeight: "500", color: "var(--ink-muted)" };
const BODY = { fontSize: "14px", lineHeight: "1.5", color: "var(--ink-muted)" };

const CAN = ["w.ask.can.1", "w.ask.can.2", "w.ask.can.3", "w.ask.can.4", "w.ask.can.5"];
const CANNOT = ["w.ask.cannot.1", "w.ask.cannot.2", "w.ask.cannot.3"];

function ScopeList({ keys, icon, stroke }) {
  const t = useT();
  return (
    <ul style={LIST}>
      {keys.map((key) => (
        <li key={key} style={ITEM}>
          <Icon name={icon} size={16} stroke={stroke} strokeWidth={1.75} />
          <span>{t(key)}</span>
        </li>
      ))}
    </ul>
  );
}

/** "What I can answer" with its "Not in scope" list, then "Same numbers as Hisaab". */
export default function ScopeCards() {
  const t = useT();
  return (
    <>
      <WCard pad="20px" gap="14px">
        <WCardHead title={t("w.ask.can.title")} />
        <ScopeList keys={CAN} icon="check" stroke="var(--trend-up)" />
        <span style={LABEL}>{t("w.ask.cannot.title")}</span>
        <ScopeList keys={CANNOT} icon="x" stroke="var(--danger-text)" />
      </WCard>
      <WCard pad="20px" gap="14px">
        <WCardHead title={t("w.ask.same.title")} />
        <span style={BODY}>{t("w.ask.same.body")}</span>
        <WButton variant="secondary" size={40} icon="chart-column" to="/hisaab">
          {t("w.ask.open.hisaab")}
        </WButton>
      </WCard>
    </>
  );
}
