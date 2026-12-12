// The Jobs page of a worker with no jobs yet: "Say your first job", one example line and the hold-to-speak bar.
// No filters, no table, no Export, no side cards.
import { useRef } from "react";
import { VoiceBar } from "@/components/ts/r3/index.ts";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const HOLD_MS = 350; // a press shorter than this is a tap: listening goes on until Stop
const HERO = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "12px",
  padding: "64px 24px",
  borderRadius: "24px",
  background: "var(--primary-mist)",
  textAlign: "center",
};
const HEADLINE = { fontSize: "var(--t26, 26px)", fontWeight: "600", color: "var(--ink-display)" };
const LEDE = { fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)", maxWidth: "420px" };
const BAR = { width: "100%", maxWidth: "360px", marginTop: "12px" };

/** The empty state: the content of the main column. Props: none. */
export default function EmptyHero() {
  const t = useT();
  const voice = useVoice();
  const pressedAt = useRef(0);
  return (
    <div style={HERO}>
      <span style={HEADLINE}>{t("r3.jobs.emptyTitle")}</span>
      <span style={LEDE}>{t("r3.jobs.emptyHint")}</span>
      <div style={BAR}>
        <VoiceBar
          label={t("r3.jobs.holdSay")}
          keyboardLabel={t("voice.dock.type")}
          onHoldStart={() => {
            pressedAt.current = Date.now();
            voice.startListening?.();
          }}
          onHoldEnd={() => {
            if (Date.now() - pressedAt.current >= HOLD_MS) voice.stopListening?.();
          }}
          onKeyboard={() => document.querySelector("textarea")?.focus()}
        />
      </div>
    </div>
  );
}
