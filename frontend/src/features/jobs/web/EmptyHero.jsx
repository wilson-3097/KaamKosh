// The Jobs page of a worker with no jobs yet (en-web-empty): the hero with the three hint tiles and
// the dashed "Finished jobs" card. No filters, no table, no Export, no side cards.

import { SERIF } from "@/components/ts/tokens.js";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { useT } from "@/i18n/index.jsx";

const HERO = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "20px",
  padding: "48px",
  borderRadius: "24px",
  background: "var(--primary-mist)",
};
const HEADLINE = {
  fontFamily: SERIF,
  fontSize: "48px",
  lineHeight: "48px",
  letterSpacing: "-0.02em",
  color: "var(--ink-display)",
};
const LEDE = {
  fontSize: "16px",
  lineHeight: "1.5",
  color: "var(--ink-muted)",
  maxWidth: "560px",
};
const TILES = { display: "flex", flexWrap: "wrap", gap: "10px", width: "100%" };
const TILE = {
  flex: "1 1 160px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  padding: "16px",
  borderRadius: "12px",
  background: "var(--surface)",
  border: "1px solid var(--line)",
};
const TILE_NUMBER = { fontSize: "13px", color: "var(--ink-muted)" };
const TILE_TITLE = { fontSize: "16px", fontWeight: "600" };
const TILE_HINT = { fontSize: "13px", color: "var(--ink-muted)" };
const DASHED = {
  padding: "32px",
  textAlign: "center",
  fontSize: "14px",
  color: "var(--ink-muted)",
  border: "1px dashed var(--line)",
  borderRadius: "8px",
};

const STEPS = [
  ["1", "w.solo.empty.who", "w.solo.empty.who.hint"],
  ["2", "w.solo.empty.what", "w.solo.empty.what.hint"],
  ["3", "w.solo.empty.much", "w.solo.empty.much.hint"],
];

/** The hero and the empty "Finished jobs" card: the content of the main column. Props: none. */
export default function EmptyHero() {
  const t = useT();
  return (
    <>
      <div style={HERO}>
        <span style={HEADLINE}>{t("w.solo.empty.title")}</span>
        <span style={LEDE}>{t("w.solo.empty.lede")}</span>
        <div style={TILES}>
          {STEPS.map(([number, title, hint]) => (
            <div key={number} style={TILE}>
              <span style={TILE_NUMBER}>{number}</span>
              <span style={TILE_TITLE}>{t(title)}</span>
              <span style={TILE_HINT}>{t(hint)}</span>
            </div>
          ))}
        </div>
      </div>
      <WCard pad="20px" gap="14px">
        <WCardHead title={t("w.solo.empty.card")} />
        <div style={DASHED}>{t("w.solo.empty.line")}</div>
      </WCard>
    </>
  );
}
