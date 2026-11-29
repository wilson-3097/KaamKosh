// The dark Ask card of the Hisaab side column (en-web-imran-hisaab, en-web-meena-hisaab): intro,
// three suggested questions, mic and one-line composer. It answers nothing itself: a chip or a
// typed question opens /ask with the question in router state, and the Ask page sends it once.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MicButton52 } from "@/components/ts/w/dark/DarkButton.jsx";
import { DarkComposer } from "@/components/ts/w/dark/DarkComposer.jsx";
import { PanelHeader, PanelMicRow, PanelShell } from "@/components/ts/w/dark/Panel.jsx";
import { SuggestionChip, SuggestionList } from "@/components/ts/w/dark/ReplyParts.jsx";
import { useT } from "@/i18n/index.jsx";

// en-web-imran-hisaab: the paragraph under the header.
const INTRO = {
  margin: "0",
  fontSize: "14px",
  lineHeight: "1.55",
  color: "var(--on-shell-muted)",
};

// FOUNDATION: the solo artboard (en-web-imran-hisaab) draws its chips as <a> (content-box), 50px
// high (min-height 36 + 12 padding + 2 border); the manager artboard (en-web-meena-hisaab) draws
// <button> (border-box), 36px high, which is the kit's SuggestionChip. The kit has only the 36px
// one, so a solo worker's chips are drawn here with the 50px box.
const CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  boxSizing: "content-box",
  minHeight: "36px",
  padding: "6px 12px",
  borderRadius: "999px",
  background: "var(--shell-overlay)",
  border: "1px solid var(--shell-line)",
  color: "#ffffff",
  fontSize: "13px",
  textDecoration: "none",
  textAlign: "left",
  fontFamily: "inherit",
  cursor: "pointer",
};
const CHIP_DOT = {
  width: "6px",
  height: "6px",
  borderRadius: "999px",
  background: "var(--data-coral)",
};

// The three chips of each kind of shop, as drawn (the manager's first one asks about people).
const CHIPS = {
  solo: ["w.hisaab.ask.earned", "w.hisaab.ask.types", "w.hisaab.ask.pending"],
  manager: ["w.hisaab.ask.people", "w.hisaab.ask.pending", "w.hisaab.ask.earned"],
};

/** The Ask panel. `solo` picks the suggested questions of a solo worker or of a manager. */
export default function AskPanel({ solo }) {
  const t = useT();
  const navigate = useNavigate();
  const [draft, setDraft] = useState("");

  const ask = (question) => navigate("/ask", { state: { question } });

  return (
    <PanelShell>
      <PanelHeader variant="ask" title={t("nav.ask")} />
      <p style={INTRO}>{t("w.hisaab.ask.intro")}</p>
      <SuggestionList>
        {CHIPS[solo ? "solo" : "manager"].map((key) =>
          solo ? (
            <button
              key={key}
              type="button"
              className="kk-hover-dark"
              style={CHIP}
              onClick={() => ask(t(key))}
            >
              <span aria-hidden="true" style={CHIP_DOT} />
              {t(key)}
            </button>
          ) : (
            <SuggestionChip key={key} onClick={() => ask(t(key))}>
              {t(key)}
            </SuggestionChip>
          ),
        )}
      </SuggestionList>
      <PanelMicRow>
        {/* The mic opens the Ask page with the box focused: the page owns recording. */}
        <MicButton52
          label={t("voice.panel.speak")}
          onClick={() => navigate("/ask", { state: { focus: true } })}
        />
        <DarkComposer
          value={draft}
          onChange={setDraft}
          onSubmit={ask}
          placeholder={t("w.hisaab.ask.placeholder")}
          label={t("voice.panel.sentence")}
          sendLabel={t("voice.panel.send")}
        />
      </PanelMicRow>
    </PanelShell>
  );
}
