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
        {CHIPS[solo ? "solo" : "manager"].map((key) => (
          <SuggestionChip key={key} box={solo ? "content" : "border"} onClick={() => ask(t(key))}>
            {t(key)}
          </SuggestionChip>
        ))}
      </SuggestionList>
      <PanelMicRow>
        {/* The mic opens the Ask page listening: the page owns recording. */}
        <MicButton52
          label={t("voice.panel.speak")}
          onClick={() => navigate("/ask", { state: { listen: true } })}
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
