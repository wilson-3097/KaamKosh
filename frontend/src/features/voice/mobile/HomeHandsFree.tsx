import { useState } from "react";
import { isLive, tapSwitch } from "@/features/voice/HandsFreeToggle.jsx";
import { handsStatusKey } from "@/features/voice/handsWords.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

// The hands-free switch on the phone Home, under the greeting: one 48 px pill, the same persisted setting as the one in
// the voice screen. On, it asks for the microphone inside the tap and says what it is listening for.
export default function HomeHandsFree() {
  const t = useT();
  // biome-ignore lint/suspicious/noExplicitAny: the provider's value is plain JS with a documented shape
  const hf = (useVoice() as any).handsFree;
  const [bump, setBump] = useState(false);
  if (!hf || (!hf.available && !hf.on)) return null;
  const live = isLive(hf);
  return (
    <div
      data-hands-home=""
      style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}
    >
      <button
        type="button"
        role="switch"
        aria-checked={hf.on}
        className="kk-btn-reset"
        data-hands-state={hf.state}
        onClick={() => {
          setBump(true);
          tapSwitch(hf);
        }}
        onAnimationEnd={() => setBump(false)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          minHeight: 48,
          padding: "0 16px 0 12px",
          borderRadius: 24,
          border: `1px solid ${hf.on ? "var(--primary-line)" : "var(--line)"}`,
          background: hf.on ? "var(--primary-soft)" : "var(--surface)",
          color: hf.on ? "var(--primary-text)" : "var(--ink-muted)",
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        <span
          aria-hidden="true"
          className={bump ? "kk-bump" : undefined}
          style={{
            position: "relative",
            width: 40,
            height: 24,
            borderRadius: 999,
            background: hf.on ? "var(--primary)" : "var(--line-strong)",
          }}
        >
          <span
            className="kk-spring"
            style={{
              position: "absolute",
              top: 3,
              left: 3,
              width: 18,
              height: 18,
              borderRadius: 999,
              background: "#fff",
              transform: hf.on ? "translateX(16px)" : "none",
            }}
          />
        </span>
        {t("voice.hf.label", undefined)}
      </button>
      {hf.on ? (
        <span
          role="status"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            color: "var(--ink-muted)",
          }}
        >
          {live ? (
            <span
              className="kk-pulse"
              aria-hidden="true"
              style={{ width: 8, height: 8, borderRadius: 999, background: "var(--primary)" }}
            />
          ) : null}
          {t(handsStatusKey(hf), undefined)}
        </span>
      ) : null}
    </div>
  );
}
