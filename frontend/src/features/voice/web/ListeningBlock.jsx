import { useEffect, useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { LISTEN_SECONDS } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { countdown } from "@/lib/format.js";

// web-listening and web-voice-states S11: the block inside the ringed panel.
const BLOCK = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "14px",
  padding: "8px 0",
};
const TITLE_ROW = { display: "flex", alignItems: "center", gap: "8px" };
const REC_DOT = {
  width: "10px",
  height: "10px",
  borderRadius: "999px",
  background: "var(--field-ink)",
};
const TITLE = { fontSize: "18px", fontWeight: "600", color: "var(--field-ink)" };
const BARS = { display: "flex", alignItems: "center", gap: "3px", height: "40px" };
const TIMER = {
  fontSize: "36px",
  lineHeight: "40px",
  fontWeight: "600",
  fontVariantNumeric: "tabular-nums",
  color: "var(--field-ink)",
};
const TRACK = {
  width: "100%",
  height: "6px",
  borderRadius: "999px",
  background: "var(--field-chip)",
};
const CAP = { fontSize: "13px", color: "var(--on-shell-muted)" };
// Black stop button with a flat 8px halo.
const STOP = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "72px",
  height: "72px",
  borderRadius: "999px",
  background: "var(--ink)",
  border: "0",
  boxShadow: "0 0 0 8px var(--field-rule)",
  textDecoration: "none",
  fontFamily: "inherit",
  cursor: "pointer",
};
const HINT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "13px",
  color: "var(--on-shell-muted)",
};

const KBD = {
  display: "inline-flex",
  alignItems: "center",
  height: "22px",
  padding: "0 6px",
  borderRadius: "6px",
  background: "var(--field-chip)",
  border: "1px solid var(--field-rule)",
  color: "var(--field-ink)",
  fontFamily: "inherit",
  fontSize: "12px",
  fontWeight: "600",
};
/** The key cap on the field: ink text (the dark Kbd is white, which is never allowed on the field). */
export function FieldKbd({ children }) {
  return <kbd style={KBD}>{children}</kbd>;
}

const SHOWN = 28;
// A bar is 6px at silence and 36px at full level; lit above this level.
const LIT = 0.05;
// The heights the artboard draws: 22 lit bars then 6 at rest. Shown instead of live levels when
// the person asked for reduced motion.
const DRAWN = [
  8, 14, 22, 30, 18, 26, 34, 20, 12, 24, 36, 28, 16, 22, 30, 14, 10, 20, 26, 18, 12, 8, 6, 6, 6, 6,
  6, 6,
];

/** The bars to draw: [{ height in px, lit }], 28 of them, the newest level last. */
export function barsOf(levels, still) {
  if (still) return DRAWN.map((height, at) => ({ height, lit: at < 22 }));
  const last = (levels ?? []).slice(-SHOWN);
  const bars = [];
  for (let at = 0; at < SHOWN; at += 1) {
    const level = last[at - (SHOWN - last.length)] ?? 0;
    const lit = level > LIT;
    bars.push({ height: lit ? 6 + Math.round(level * 30) : 6, lit });
  }
  return bars;
}

function useReducedMotion() {
  const [still, setStill] = useState(() => query()?.matches ?? false);
  useEffect(() => {
    const list = query();
    if (!list) return undefined;
    const sync = () => setStill(list.matches);
    list.addEventListener?.("change", sync);
    return () => list.removeEventListener?.("change", sync);
  }, []);
  return still;
}

function query() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
}

/**
 * ListeningBlock({ levels, secondsLeft, onStop })
 * The mic is open: red dot and "Listening", 28 level bars (the last 28 of the 38 the loop keeps),
 * the countdown, a track that empties over the 30 seconds, the cap line and the 72px Stop button.
 */
export function ListeningBlock({ levels, secondsLeft, onStop }) {
  const t = useT();
  const still = useReducedMotion();
  const left = Math.min(LISTEN_SECONDS, Math.max(0, secondsLeft ?? 0));
  const width = `${Math.round((left / LISTEN_SECONDS) * 10000) / 100}%`;
  return (
    <div style={BLOCK} data-part="listening" data-panel-body="listening">
      <div style={TITLE_ROW}>
        <span aria-hidden="true" className="kk-rec" style={REC_DOT} />
        <span style={TITLE}>{t("w.voice.listening")}</span>
      </div>
      <div aria-hidden="true" style={BARS}>
        {barsOf(levels, still).map((bar, at) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the 28 slots are fixed positions, a bar has no identity.
            key={at}
            className="kk-bar"
            style={{
              width: "4px",
              height: `${bar.height}px`,
              borderRadius: "999px",
              background: bar.lit ? "var(--field-ink)" : "var(--field-rule)",
            }}
          />
        ))}
      </div>
      <span style={TIMER}>{countdown(left)}</span>
      <div
        role="progressbar"
        aria-label={t("w.voice.listening")}
        aria-valuemin={0}
        aria-valuemax={LISTEN_SECONDS}
        aria-valuenow={Math.ceil(left)}
        aria-valuetext={t("w.voice.left", { n: Math.ceil(left) })}
        style={TRACK}
      >
        <div
          className="kk-progress"
          style={{
            width,
            height: "6px",
            borderRadius: "999px",
            background: "var(--field-ink)",
          }}
        />
      </div>
      <span style={CAP}>{t("w.voice.left", { n: Math.ceil(left) })}</span>
      <button type="button" aria-label={t("w.voice.stop.label")} style={STOP} onClick={onStop}>
        <Icon name="square" size={28} stroke="var(--field)" strokeWidth={2} />
      </button>
      <span style={HINT}>
        {t("w.voice.stop.before")}
        <FieldKbd>{t("voice.kbd.space")}</FieldKbd>
        {t("w.voice.stop.after")}
      </span>
    </div>
  );
}

export default ListeningBlock;
